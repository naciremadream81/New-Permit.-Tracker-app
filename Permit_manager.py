# app.py
from __future__ import annotations

import os
from datetime import datetime, date
from enum import Enum
from typing import List, Optional, Annotated

from fastapi import FastAPI, Depends, HTTPException, Query, Body, Header, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ConfigDict
from sqlalchemy import (
    create_engine, String, Integer, Boolean, Date, DateTime, Enum as SAEnum,
    ForeignKey, UniqueConstraint, Index, func, text
)
from sqlalchemy.orm import (
    DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker, Session
)
from sqlalchemy.exc import IntegrityError
from starlette.responses import StreamingResponse
from io import StringIO

# ---------------------------
# Config
# ---------------------------

DEFAULT_DB = "sqlite:///./permitpkg.db"
DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_DB)
API_KEY = os.getenv("API_KEY")  # optional; if set, required via X-API-Key

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    future=True,
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False, future=True)


def get_db() -> Session:
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except:  # noqa: E722
        db.rollback()
        raise
    finally:
        db.close()


def api_key_guard(x_api_key: Optional[str] = Header(default=None)):
    if API_KEY and x_api_key != API_KEY:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid API key")


AuthDep = Annotated[None, Depends(api_key_guard)]


# ---------------------------
# Domain Enums
# ---------------------------

class PackageStatus(str, Enum):
    Draft = "Draft"
    InReview = "In Review"
    CorrectionsNeeded = "Corrections Needed"
    ApprovedForDelivery = "Approved for Delivery"
    DeliveredToBilling = "Delivered to Billing"
    OnHold = "On Hold"


ALLOWED_TRANSITIONS = {
    PackageStatus.Draft: {PackageStatus.InReview, PackageStatus.OnHold},
    PackageStatus.InReview: {PackageStatus.CorrectionsNeeded, PackageStatus.ApprovedForDelivery, PackageStatus.OnHold},
    PackageStatus.CorrectionsNeeded: {PackageStatus.InReview, PackageStatus.OnHold},
    PackageStatus.ApprovedForDelivery: {PackageStatus.DeliveredToBilling, PackageStatus.OnHold},
    PackageStatus.DeliveredToBilling: set(),
    PackageStatus.OnHold: {PackageStatus.Draft, PackageStatus.InReview, PackageStatus.CorrectionsNeeded, PackageStatus.ApprovedForDelivery},
}

# ---------------------------
# ORM Models
# ---------------------------

class Base(DeclarativeBase):
    pass


class County(Base):
    __tablename__ = "county"
    code: Mapped[str] = mapped_column(String(32), primary_key=True)  # e.g. "BROWARD"
    name: Mapped[str] = mapped_column(String(64), unique=True, index=True)

    templates: Mapped[List["ChecklistTemplate"]] = relationship(back_populates="county", cascade="all, delete-orphan")


class ChecklistTemplate(Base):
    __tablename__ = "checklist_template"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    county_code: Mapped[Optional[str]] = mapped_column(String(32), ForeignKey("county.code", ondelete="CASCADE"), nullable=True)  # None => statewide default
    permit_type: Mapped[str] = mapped_column(String(64))
    version: Mapped[int] = mapped_column(Integer, default=1)
    title: Mapped[str] = mapped_column(String(128))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    county: Mapped[Optional[County]] = relationship(back_populates="templates")
    items: Mapped[List["ChecklistItemTemplate"]] = relationship(back_populates="template", cascade="all, delete-orphan")

    __table_args__ = (
        UniqueConstraint("county_code", "permit_type", "version", name="uq_template_scope"),
        Index("ix_template_scope", "county_code", "permit_type", unique=False),
    )


class ChecklistItemTemplate(Base):
    __tablename__ = "checklist_item_template"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    template_id: Mapped[int] = mapped_column(ForeignKey("checklist_template.id", ondelete="CASCADE"))
    sort_order: Mapped[int] = mapped_column(Integer)
    label: Mapped[str] = mapped_column(String(256))
    required: Mapped[bool] = mapped_column(Boolean, default=True)
    hint: Mapped[Optional[str]] = mapped_column(String(512))

    template: Mapped[ChecklistTemplate] = relationship(back_populates="items")

    __table_args__ = (
        Index("ix_item_template_sort", "template_id", "sort_order"),
    )


class Customer(Base):
    __tablename__ = "customer"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(128))
    email: Mapped[Optional[str]] = mapped_column(String(128))
    phone: Mapped[Optional[str]] = mapped_column(String(64))
    address1: Mapped[Optional[str]] = mapped_column(String(128))
    city: Mapped[Optional[str]] = mapped_column(String(64))
    state: Mapped[Optional[str]] = mapped_column(String(32))
    zip: Mapped[Optional[str]] = mapped_column(String(16))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Contractor(Base):
    __tablename__ = "contractor"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    company_name: Mapped[str] = mapped_column(String(128))
    contact_name: Mapped[Optional[str]] = mapped_column(String(128))
    email: Mapped[Optional[str]] = mapped_column(String(128))
    phone: Mapped[Optional[str]] = mapped_column(String(64))
    license_number: Mapped[Optional[str]] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PermitPackage(Base):
    __tablename__ = "permit_package"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    accela_record_id: Mapped[Optional[str]] = mapped_column(String(64))
    county_code: Mapped[str] = mapped_column(String(32), ForeignKey("county.code"))
    permit_type: Mapped[str] = mapped_column(String(64))
    customer_id: Mapped[int] = mapped_column(ForeignKey("customer.id"))
    contractor_id: Mapped[int] = mapped_column(ForeignKey("contractor.id"))
    site_address: Mapped[Optional[str]] = mapped_column(String(256))
    parcel_apn: Mapped[Optional[str]] = mapped_column(String(64))
    jurisdiction: Mapped[Optional[str]] = mapped_column(String(64))
    status: Mapped[PackageStatus] = mapped_column(SAEnum(PackageStatus), default=PackageStatus.Draft)
    due_date: Mapped[Optional[date]] = mapped_column(Date)
    assigned_to: Mapped[Optional[str]] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), server_onupdate=func.now())

    county: Mapped[County] = relationship()
    customer: Mapped[Customer] = relationship()
    contractor: Mapped[Contractor] = relationship()
    tasks: Mapped[List["PackageTask"]] = relationship(back_populates="package", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_pkg_filters", "status", "county_code", "permit_type"),
    )


class PackageTask(Base):
    __tablename__ = "permit_package_task"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    package_id: Mapped[int] = mapped_column(ForeignKey("permit_package.id", ondelete="CASCADE"))
    sort_order: Mapped[int] = mapped_column(Integer)
    label: Mapped[str] = mapped_column(String(256))
    required: Mapped[bool] = mapped_column(Boolean, default=True)
    completed: Mapped[bool] = mapped_column(Boolean, default=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))

    package: Mapped[PermitPackage] = relationship(back_populates="tasks")

    __table_args__ = (
        Index("ix_pkg_task_sort", "package_id", "sort_order"),
    )


# ---------------------------
# Pydantic Schemas
# ---------------------------

class CountyOut(BaseModel):
    code: str
    name: str
    model_config = ConfigDict(from_attributes=True)


class ChecklistItemTemplateIn(BaseModel):
    sort_order: int
    label: str
    required: bool = True
    hint: Optional[str] = None


class ChecklistTemplateIn(BaseModel):
    county_code: Optional[str] = Field(None, description="None means statewide default")
    permit_type: str
    title: str
    version: int = 1
    items: List[ChecklistItemTemplateIn]


class ChecklistItemOut(BaseModel):
    sort_order: int
    label: str
    required: bool
    hint: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


class ChecklistTemplateOut(BaseModel):
    id: int
    county_code: Optional[str]
    permit_type: str
    title: str
    version: int
    is_active: bool
    items: List[ChecklistItemOut]
    model_config = ConfigDict(from_attributes=True)


class CustomerIn(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    address1: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip: Optional[str] = None


class ContractorIn(BaseModel):
    company_name: str
    contact_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    license_number: Optional[str] = None


class PackageCreateIn(BaseModel):
    accela_record_id: Optional[str] = None
    county_code: str
    permit_type: str
    customer: CustomerIn
    contractor: ContractorIn
    site_address: Optional[str] = None
    parcel_apn: Optional[str] = None
    jurisdiction: Optional[str] = None
    due_date: Optional[date] = None
    assigned_to: Optional[str] = None


class PackageTaskOut(BaseModel):
    id: int
    sort_order: int
    label: str
    required: bool
    completed: bool
    completed_at: Optional[datetime]
    model_config = ConfigDict(from_attributes=True)


class PackageOut(BaseModel):
    id: int
    status: PackageStatus
    county_code: str
    permit_type: str
    accela_record_id: Optional[str]
    customer_name: str
    contractor_company: str
    due_date: Optional[date]
    assigned_to: Optional[str]
    tasks: List[PackageTaskOut]
    model_config = ConfigDict(from_attributes=True)


class StatusUpdateIn(BaseModel):
    new_status: PackageStatus


# ---------------------------
# App & Startup
# ---------------------------

app = FastAPI(title="Permit Package Manager — Florida Counties", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_methods=["*"], allow_headers=["*"], allow_credentials=True
)

FL_COUNTIES = [
    "Alachua","Baker","Bay","Bradford","Brevard","Broward","Calhoun","Charlotte","Citrus","Clay","Collier","Columbia",
    "DeSoto","Dixie","Duval","Escambia","Flagler","Franklin","Gadsden","Gilchrist","Glades","Gulf","Hamilton","Hardee",
    "Hendry","Hernando","Highlands","Hillsborough","Holmes","Indian River","Jackson","Jefferson","Lafayette","Lake","Lee",
    "Leon","Levy","Liberty","Madison","Manatee","Marion","Martin","Miami-Dade","Monroe","Nassau","Okaloosa","Okeechobee",
    "Orange","Osceola","Palm Beach","Pasco","Pinellas","Polk","Putnam","Santa Rosa","Sarasota","Seminole","St. Johns",
    "St. Lucie","Sumter","Suwannee","Taylor","Union","Volusia","Wakulla","Walton","Washington"
]


def _seed_counties(db: Session):
    existing = {c.name for c in db.query(County).all()}
    to_add = []
    for name in FL_COUNTIES:
        if name not in existing:
            code = name.upper().replace(" ", "").replace("-", "")
            to_add.append(County(code=code, name=name))
    if to_add:
        db.add_all(to_add)


def _seed_mobile_home_default(db: Session):
    # Statewide default (county_code=None) Mobile Home
    exists = db.query(ChecklistTemplate).filter(
        ChecklistTemplate.county_code.is_(None),
        ChecklistTemplate.permit_type == "Mobile Home",
        ChecklistTemplate.version == 1
    ).first()
    if exists:
        return
    tpl = ChecklistTemplate(
        county_code=None,
        permit_type="Mobile Home",
        version=1,
        title="Mobile Home – Florida Default",
        is_active=True
    )
    items = [
        (10, "Completed Application Form", True, "Agency application"),
        (20, "Owner Information Verified", True, None),
        (30, "Contractor License & Insurance", True, None),
        (40, "Site Address & Parcel/APN", True, None),
        (50, "Installation Checklist", True, "Foundation/piers, tie-down plan"),
        (60, "Site Plan", True, None),
        (70, "Foundation/Blocking Details", True, None),
        (80, "Tie-Down/Anchor Details", True, None),
        (90, "Wind Zone Compliance", True, None),
        (100, "Elevation/Flood Zone Data", True, None),
        (110, "Utility Connections", True, None),
        (120, "Zoning/Use Approval", True, None),
        (130, "Owner Authorization / ID", True, None),
        (140, "Serial/VIN Verification", True, None),
        (150, "Notice of Commencement (if applicable)", False, None),
        (160, "Impact Fees / Receipts", False, None),
        (170, "Park/HOA Authorization (if applicable)", False, None),
    ]
    db.add(tpl)
    db.flush()
    db.add_all([
        ChecklistItemTemplate(template_id=tpl.id, sort_order=o, label=l, required=req, hint=h)
        for (o, l, req, h) in items
    ])


@app.on_event("startup")
def startup():
    Base.metadata.create_all(engine)
    with SessionLocal.begin() as db:
        _seed_counties(db)
        _seed_mobile_home_default(db)


# ---------------------------
# Helpers
# ---------------------------

def _active_template_for(db: Session, county_code: str, permit_type: str) -> Optional[ChecklistTemplate]:
    county_tpl = db.query(ChecklistTemplate).filter(
        ChecklistTemplate.county_code == county_code,
        ChecklistTemplate.permit_type == permit_type,
        ChecklistTemplate.is_active.is_(True)
    ).order_by(ChecklistTemplate.version.desc()).first()
    if county_tpl:
        return county_tpl
    return db.query(ChecklistTemplate).filter(
        ChecklistTemplate.county_code.is_(None),
        ChecklistTemplate.permit_type == permit_type,
        ChecklistTemplate.is_active.is_(True)
    ).order_by(ChecklistTemplate.version.desc()).first()


def _instantiate_tasks(db: Session, package: PermitPackage, tpl: ChecklistTemplate):
    ordered = sorted(tpl.items, key=lambda i: (i.sort_order, i.id))
    db.add_all([
        PackageTask(package_id=package.id, sort_order=i.sort_order, label=i.label, required=i.required)
        for i in ordered
    ])


def _enforce_transition(old: PackageStatus, new: PackageStatus, all_required_done: bool):
    if new not in ALLOWED_TRANSITIONS[old]:
        raise HTTPException(status_code=400, detail=f"Illegal transition {old} → {new}")
    if new == PackageStatus.ApprovedForDelivery and not all_required_done:
        raise HTTPException(status_code=409, detail="All required checklist items must be completed before approval")


def _ready_for_billing(pkg: PermitPackage) -> bool:
    if pkg.status != PackageStatus.ApprovedForDelivery:
        return False
    req_left = any(t.required and not t.completed for t in pkg.tasks)
    return not req_left


# ---------------------------
# Routes — Counties & Templates
# ---------------------------

@app.get("/counties", response_model=List[CountyOut])
def list_counties(db: Session = Depends(get_db), _auth: AuthDep = None):
    return db.query(County).order_by(County.name).all()


@app.get("/admin/templates", response_model=List[ChecklistTemplateOut])
def list_templates(
    permit_type: Optional[str] = Query(default=None),
    county_code: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _auth: AuthDep = None
):
    q = db.query(ChecklistTemplate).order_by(
        ChecklistTemplate.county_code().nullsfirst(), ChecklistTemplate.permit_type, ChecklistTemplate.version.desc()
    )
    if permit_type:
        q = q.filter(ChecklistTemplate.permit_type == permit_type)
    if county_code == "*":
        q = q.filter(ChecklistTemplate.county_code.is_(None))
    elif county_code:
        q = q.filter(ChecklistTemplate.county_code == county_code)
    return q.all()


@app.post("/admin/templates", response_model=ChecklistTemplateOut, status_code=201)
def create_template(payload: ChecklistTemplateIn, db: Session = Depends(get_db), _auth: AuthDep = None):
    county_code = payload.county_code
    if county_code:
        county = db.get(County, county_code)
        if not county:
            raise HTTPException(404, f"County {county_code} not found")
    tpl = ChecklistTemplate(
        county_code=county_code,
        permit_type=payload.permit_type,
        version=payload.version,
        title=payload.title,
        is_active=True,
    )
    db.add(tpl)
    db.flush()
    items = [
        ChecklistItemTemplate(template_id=tpl.id, sort_order=i.sort_order, label=i.label, required=i.required, hint=i.hint)
        for i in payload.items
    ]
    db.add_all(items)
    return tpl


class CloneRequest(BaseModel):
    source_county_code: Optional[str] = None  # None → statewide
    target_county_code: str
    permit_type: str
    new_version: int = 1
    title: Optional[str] = None


@app.post("/admin/templates/clone", response_model=ChecklistTemplateOut, status_code=201)
def clone_template(req: CloneRequest, db: Session = Depends(get_db), _auth: AuthDep = None):
    if not db.get(County, req.target_county_code):
        raise HTTPException(404, f"Target county {req.target_county_code} not found")
    src = db.query(ChecklistTemplate).filter(
        (ChecklistTemplate.county_code == req.source_county_code) if req.source_county_code else ChecklistTemplate.county_code.is_(None),
        ChecklistTemplate.permit_type == req.permit_type,
        ChecklistTemplate.is_active.is_(True)
    ).order_by(ChecklistTemplate.version.desc()).first()
    if not src:
        raise HTTPException(404, "Source template not found")
    new_tpl = ChecklistTemplate(
        county_code=req.target_county_code,
        permit_type=req.permit_type,
        version=req.new_version,
        title=req.title or f"{req.permit_type} – {req.target_county_code} v{req.new_version}",
        is_active=True
    )
    db.add(new_tpl)
    db.flush()
    db.add_all([
        ChecklistItemTemplate(template_id=new_tpl.id, sort_order=i.sort_order, label=i.label, required=i.required, hint=i.hint)
        for i in src.items
    ])
    return new_tpl


# ---------------------------
# Routes — Packages
# ---------------------------

@app.post("/packages", response_model=PackageOut, status_code=201)
def create_package(payload: PackageCreateIn, db: Session = Depends(get_db), _auth: AuthDep = None):
    if not db.get(County, payload.county_code):
        raise HTTPException(404, f"County {payload.county_code} not found")
    tpl = _active_template_for(db, payload.county_code, payload.permit_type)
    if tpl is None:
        raise HTTPException(409, f"No checklist template for permit_type='{payload.permit_type}'. Create county template or statewide default first.")
    cust = Customer(
        name=payload.customer.name, email=payload.customer.email, phone=payload.customer.phone,
        address1=payload.customer.address1, city=payload.customer.city, state=payload.customer.state, zip=payload.customer.zip
    )
    cont = Contractor(
        company_name=payload.contractor.company_name, contact_name=payload.contractor.contact_name,
        email=payload.contractor.email, phone=payload.contractor.phone, license_number=payload.contractor.license_number
    )
    db.add_all([cust, cont])
    db.flush()
    pkg = PermitPackage(
        accela_record_id=payload.accela_record_id,
        county_code=payload.county_code,
        permit_type=payload.permit_type,
        customer_id=cust.id,
        contractor_id=cont.id,
        site_address=payload.site_address,
        parcel_apn=payload.parcel_apn,
        jurisdiction=payload.jurisdiction,
        due_date=payload.due_date,
        assigned_to=payload.assigned_to,
        status=PackageStatus.Draft
    )
    db.add(pkg)
    db.flush()
    _instantiate_tasks(db, pkg, tpl)
    db.refresh(pkg)
    return PackageOut(
        id=pkg.id,
        status=pkg.status,
        county_code=pkg.county_code,
        permit_type=pkg.permit_type,
        accela_record_id=pkg.accela_record_id,
        customer_name=cust.name,
        contractor_company=cont.company_name,
        due_date=pkg.due_date,
        assigned_to=pkg.assigned_to,
        tasks=[PackageTaskOut.model_validate(t) for t in pkg.tasks]
    )


@app.get("/packages", response_model=List[PackageOut])
def list_packages(
    status_filter: Optional[PackageStatus] = Query(default=None),
    county_code: Optional[str] = Query(default=None),
    permit_type: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _auth: AuthDep = None
):
    q = db.query(PermitPackage).order_by(PermitPackage.created_at.desc())
    if status_filter:
        q = q.filter(PermitPackage.status == status_filter)
    if county_code:
        q = q.filter(PermitPackage.county_code == county_code)
    if permit_type:
        q = q.filter(PermitPackage.permit_type == permit_type)
    pkgs = q.all()
    out: List[PackageOut] = []
    for p in pkgs:
        out.append(PackageOut(
            id=p.id,
            status=p.status,
            county_code=p.county_code,
            permit_type=p.permit_type,
            accela_record_id=p.accela_record_id,
            customer_name=p.customer.name,
            contractor_company=p.contractor.company_name,
            due_date=p.due_date,
            assigned_to=p.assigned_to,
            tasks=[PackageTaskOut.model_validate(t) for t in sorted(p.tasks, key=lambda t: (t.sort_order, t.id))]
        ))
    return out


@app.get("/packages/{package_id}", response_model=PackageOut)
def get_package(package_id: int, db: Session = Depends(get_db), _auth: AuthDep = None):
    p = db.get(PermitPackage, package_id)
    if not p:
        raise HTTPException(404, "Package not found")
    return PackageOut(
        id=p.id,
        status=p.status,
        county_code=p.county_code,
        permit_type=p.permit_type,
        accela_record_id=p.accela_record_id,
        customer_name=p.customer.name,
        contractor_company=p.contractor.company_name,
        due_date=p.due_date,
        assigned_to=p.assigned_to,
        tasks=[PackageTaskOut.model_validate(t) for t in sorted(p.tasks, key=lambda t: (t.sort_order, t.id))]
    )


@app.post("/packages/{package_id}/tasks/{task_id}/toggle", response_model=PackageTaskOut)
def toggle_task(package_id: int, task_id: int, db: Session = Depends(get_db), _auth: AuthDep = None):
    t = db.get(PackageTask, task_id)
    if not t or t.package_id != package_id:
        raise HTTPException(404, "Task not found")
    t.completed = not t.completed
    t.completed_at = func.now() if t.completed else None
    db.add(t)
    db.flush()
    return PackageTaskOut.model_validate(t)


@app.patch("/packages/{package_id}/status", response_model=PackageOut)
def update_status(package_id: int, body: StatusUpdateIn, db: Session = Depends(get_db), _auth: AuthDep = None):
    p = db.get(PermitPackage, package_id)
    if not p:
        raise HTTPException(404, "Package not found")
    all_required_done = not any(t.required and not t.completed for t in p.tasks)
    _enforce_transition(p.status, body.new_status, all_required_done)
    p.status = body.new_status
    db.add(p)
    db.flush()
    db.refresh(p)
    return PackageOut(
        id=p.id,
        status=p.status,
        county_code=p.county_code,
        permit_type=p.permit_type,
        accela_record_id=p.accela_record_id,
        customer_name=p.customer.name,
        contractor_company=p.contractor.company_name,
        due_date=p.due_date,
        assigned_to=p.assigned_to,
        tasks=[PackageTaskOut.model_validate(t) for t in sorted(p.tasks, key=lambda t: (t.sort_order, t.id))]
    )


@app.get("/ready-for-billing.csv")
def ready_for_billing_csv(db: Session = Depends(get_db), _auth: AuthDep = None):
    q = db.query(PermitPackage).all()
    rows = [
        ["id", "county", "permit_type", "status", "customer", "contractor", "accela_record_id", "due_date"]
    ]
    for p in q:
        if _ready_for_billing(p):
            rows.append([
                str(p.id), p.county_code, p.permit_type, p.status.value, p.customer.name,
                p.contractor.company_name, p.accela_record_id or "", p.due_date.isoformat() if p.due_date else ""
            ])
    sio = StringIO()
    sio.write("\n".join([",".join([r.replace(",", " ") for r in row]) for row in rows]))
    sio.seek(0)
    return StreamingResponse(sio, media_type="text/csv")


# ---------------------------
# Minimal Tests (httpx + TestClient)
# ---------------------------

def _run_tests():
    from fastapi.testclient import TestClient
    with TestClient(app) as client:
        # list counties
        r = client.get("/counties")
        assert r.status_code == 200 and len(r.json()) == 67

        # ensure default template exists
        r = client.get("/admin/templates", params={"permit_type": "Mobile Home", "county_code": "*"})
        assert r.status_code == 200 and len(r.json()) >= 1

        # create a county-specific template by cloning the default
        county_code = "BROWARD"
        r = client.post("/admin/templates/clone", json={
            "source_county_code": None,
            "target_county_code": county_code,
            "permit_type": "Mobile Home",
            "new_version": 1
        })
        assert r.status_code in (200, 201)

        # create a package in that county
        pkg_payload = {
            "accela_record_id": "ACC-123",
            "county_code": county_code,
            "permit_type": "Mobile Home",
            "customer": {"name": "Jane Owner", "email": "jane@example.com"},
            "contractor": {"company_name": "Solid Install LLC", "license_number": "LIC-999"},
            "site_address": "123 Main St",
            "due_date": date.today().isoformat()
        }
        r = client.post("/packages", json=pkg_payload)
        assert r.status_code == 201
        pkg = r.json()
        pkg_id = pkg["id"]
        tasks = pkg["tasks"]
        assert len(tasks) >= 10

        # cannot approve before completing required items
        r = client.patch(f"/packages/{pkg_id}/status", json={"new_status": "Approved for Delivery"})
        assert r.status_code == 409

        # complete required tasks
        for t in tasks:
            if t["required"]:
                client.post(f"/packages/{pkg_id}/tasks/{t['id']}/toggle")

        # move through workflow
        client.patch(f"/packages/{pkg_id}/status", json={"new_status": "In Review"})
        r = client.patch(f"/packages/{pkg_id}/status", json={"new_status": "Approved for Delivery"})
        assert r.status_code == 200
        # appears in ready-for-billing
        csv_resp = client.get("/ready-for-billing.csv")
        assert csv_resp.status_code == 200
        assert "Approved for Delivery" not in csv_resp.text  # we output concise fields only
        assert str(pkg_id) in csv_resp.text

    print("All tests passed.")


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1 and sys.argv[1] == "test":
        _run_tests()
    else:
        import uvicorn
        uvicorn.run("app:app", host="0.0.0.0", port=8080, reload=True)