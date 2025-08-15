"""
FastAPI Permit Package Manager — API + domain + persistence + tests

- Tracks and organizes permit packages through a simple, enforceable workflow
- Optimized for clarity, correctness, and fast iteration
- Single-file app: run server or the built-in test suite

Run API (dev):
  uvicorn fastapi_permit_manager:app --reload --port 8080

Run tests:
  python fastapi_permit_manager.py test

Env vars:
  DATABASE_URL  (default: sqlite:///permit_api.db)
  API_KEY       (optional; if set, clients must send header X-API-Key: <value>)
"""
from __future__ import annotations

import enum
import os
import sys
import uuid
from dataclasses import dataclass
from datetime import date, datetime
from typing import List, Optional, Sequence

from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    create_engine,
    func,
    select,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, sessionmaker

# --------------------------------------------------------------------------------------
# Config / DB bootstrap
# --------------------------------------------------------------------------------------
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///permit_api.db")
API_KEY = os.getenv("API_KEY")

class Base(DeclarativeBase):
    pass

engine = create_engine(DATABASE_URL, future=True, pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False, autoflush=False, autocommit=False)

# --------------------------------------------------------------------------------------
# Domain
# --------------------------------------------------------------------------------------
class PackageStatus(str, enum.Enum):
    DRAFT = "Draft"
    IN_REVIEW = "In Review"
    CORRECTIONS = "Corrections Needed"
    APPROVED_FOR_DELIVERY = "Approved for Delivery"
    DELIVERED_TO_BILLING = "Delivered to Billing"
    ON_HOLD = "On Hold"

VALID_TRANSITIONS = {
    PackageStatus.DRAFT: {PackageStatus.IN_REVIEW, PackageStatus.ON_HOLD},
    PackageStatus.IN_REVIEW: {PackageStatus.CORRECTIONS, PackageStatus.APPROVED_FOR_DELIVERY, PackageStatus.ON_HOLD},
    PackageStatus.CORRECTIONS: {PackageStatus.IN_REVIEW, PackageStatus.ON_HOLD},
    PackageStatus.APPROVED_FOR_DELIVERY: {PackageStatus.DELIVERED_TO_BILLING, PackageStatus.ON_HOLD},
    PackageStatus.ON_HOLD: {PackageStatus.DRAFT, PackageStatus.IN_REVIEW},
    PackageStatus.DELIVERED_TO_BILLING: set(),
}

# --------------------------------------------------------------------------------------
# ORM Models (portable types for SQLite/Postgres)
# --------------------------------------------------------------------------------------
class Customer(Base):
    __tablename__ = "customer"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    email: Mapped[Optional[str]] = mapped_column(Text)
    phone: Mapped[Optional[str]] = mapped_column(Text)
    address1: Mapped[Optional[str]] = mapped_column(Text)
    address2: Mapped[Optional[str]] = mapped_column(Text)
    city: Mapped[Optional[str]] = mapped_column(Text)
    state: Mapped[Optional[str]] = mapped_column(Text)
    zip: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

class Contractor(Base):
    __tablename__ = "contractor"
    id: Mapped[int] = mapped_column(primary_key=True)
    company_name: Mapped[str] = mapped_column(Text, nullable=False)
    contact_name: Mapped[Optional[str]] = mapped_column(Text)
    email: Mapped[Optional[str]] = mapped_column(Text)
    phone: Mapped[Optional[str]] = mapped_column(Text)
    license_number: Mapped[Optional[str]] = mapped_column(Text)
    license_expiry: Mapped[Optional[date]] = mapped_column(Date)
    address1: Mapped[Optional[str]] = mapped_column(Text)
    address2: Mapped[Optional[str]] = mapped_column(Text)
    city: Mapped[Optional[str]] = mapped_column(Text)
    state: Mapped[Optional[str]] = mapped_column(Text)
    zip: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

class County(Base):
    __tablename__ = "county"
    code: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)

class ChecklistTemplate(Base):
    __tablename__ = "checklist_template"
    id: Mapped[int] = mapped_column(primary_key=True)
    county_code: Mapped[Optional[str]] = mapped_column(ForeignKey("county.code", ondelete="CASCADE"))
    permit_type: Mapped[str] = mapped_column(Text, nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    items: Mapped[List[ChecklistItemTemplate]] = relationship(back_populates="template", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_template_active", "county_code", "permit_type", "is_active"),
    )

class ChecklistItemTemplate(Base):
    __tablename__ = "checklist_item_template"
    id: Mapped[int] = mapped_column(primary_key=True)
    template_id: Mapped[int] = mapped_column(ForeignKey("checklist_template.id", ondelete="CASCADE"))
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False)
    label: Mapped[str] = mapped_column(Text, nullable=False)
    required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    hint: Mapped[Optional[str]] = mapped_column(Text)
    template: Mapped[ChecklistTemplate] = relationship(back_populates="items")

class PermitPackage(Base):
    __tablename__ = "permit_package"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    accela_record_id: Mapped[Optional[str]] = mapped_column(Text)
    county_code: Mapped[str] = mapped_column(ForeignKey("county.code"))
    permit_type: Mapped[str] = mapped_column(Text)
    customer_id: Mapped[Optional[int]] = mapped_column(ForeignKey("customer.id"))
    contractor_id: Mapped[Optional[int]] = mapped_column(ForeignKey("contractor.id"))
    site_address: Mapped[Optional[str]] = mapped_column(Text)
    parcel_apn: Mapped[Optional[str]] = mapped_column(Text)
    jurisdiction: Mapped[Optional[str]] = mapped_column(Text)
    status: Mapped[PackageStatus] = mapped_column(SAEnum(PackageStatus), nullable=False, default=PackageStatus.DRAFT)
    due_date: Mapped[Optional[date]] = mapped_column(Date)
    assigned_to: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        Index("ix_package_lookup", "status", "county_code", "permit_type"),
        CheckConstraint("status in ('Draft','In Review','Corrections Needed','Approved for Delivery','Delivered to Billing','On Hold')", name="ck_pkg_status"),
    )

class PermitPackageTask(Base):
    __tablename__ = "permit_package_task"
    id: Mapped[int] = mapped_column(primary_key=True)
    package_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("permit_package.id", ondelete="CASCADE"))
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False)
    label: Mapped[str] = mapped_column(Text, nullable=False)
    required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    completed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))

    __table_args__ = (
        Index("ix_pkg_task_pkg", "package_id", "completed"),
    )

# --------------------------------------------------------------------------------------
# Schemas
# --------------------------------------------------------------------------------------
class CustomerIn(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None

class ContractorIn(BaseModel):
    company_name: str
    contact_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    license_number: Optional[str] = None

class PackageIn(BaseModel):
    county_code: str
    permit_type: str
    site_address: Optional[str] = None
    customer_id: Optional[int] = None
    contractor_id: Optional[int] = None

class PackageUpdate(BaseModel):
    status: Optional[PackageStatus] = None
    due_date: Optional[date] = None
    assigned_to: Optional[str] = None

class PackageOut(BaseModel):
    id: uuid.UUID
    status: PackageStatus
    county_code: str
    permit_type: str
    site_address: Optional[str]
    class Config:
        from_attributes = True

class TaskToggleIn(BaseModel):
    completed: bool = True

class PackageDetailOut(BaseModel):
    id: uuid.UUID
    status: PackageStatus
    county_code: str
    permit_type: str
    site_address: Optional[str]
    tasks: List[dict]
    class Config:
        from_attributes = True

# --------------------------------------------------------------------------------------
# Seed data (counties + Mobile Home default checklist)
# --------------------------------------------------------------------------------------
FL_COUNTIES = [
    "Alachua","Baker","Bay","Bradford","Brevard","Broward","Calhoun","Charlotte","Citrus","Clay","Collier","Columbia","DeSoto","Dixie","Duval","Escambia","Flagler","Franklin","Gadsden","Gilchrist","Glades","Gulf","Hamilton","Hardee","Hendry","Hernando","Highlands","Hillsborough","Holmes","Indian River","Jackson","Jefferson","Lafayette","Lake","Lee","Leon","Levy","Liberty","Madison","Manatee","Marion","Martin","Miami-Dade","Monroe","Nassau","Okaloosa","Okeechobee","Orange","Osceola","Palm Beach","Pasco","Pinellas","Polk","Putnam","Santa Rosa","Sarasota","Seminole","St. Johns","St. Lucie","Sumter","Suwannee","Taylor","Union","Volusia","Wakulla","Walton","Washington"
]

MH_DEFAULT_ITEMS: List[tuple[int, str, bool, Optional[str]]] = [
    (10, "Completed Application Form", True, None),
    (20, "Owner Information Verified", True, None),
    (30, "Contractor License & Insurance", True, None),
    (40, "Site Address & Parcel/APN", True, None),
    (50, "Installation Checklist", True, None),
    (60, "Site Plan", True, None),
    (70, "Foundation/Blocking Details", True, None),
    (80, "Tie-Down/Anchor Details", True, None),
    (90, "Wind Zone Compliance", True, None),
    (100, "Elevation/Flood Zone Data", True, None),
    (110, "Utility Connections", True, None),
    (120, "Addressing/911 Verification", False, None),
    (130, "Zoning/Use Approval", True, None),
    (140, "Park/HOA Authorization", False, None),
    (150, "Notice of Commencement (NOC)", True, None),
    (160, "Floodplain Development Permit", False, None),
    (170, "DEP/Septic Approval", False, None),
    (180, "Product Approvals (Skirting/Stairs)", False, None),
    (190, "Impact Fees / Receipts", False, None),
    (200, "DOT Transport Permit (move-on)", False, None),
    (210, "Serial/VIN Verification", True, None),
    (220, "Photo ID & Owner Authorization", True, None),
    (230, "Fee Calculation Snapshot", True, None),
]

# --------------------------------------------------------------------------------------
# Dependencies / Utilities
# --------------------------------------------------------------------------------------

def get_db() -> Session:
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

async def api_key_guard(request: Request):
    if API_KEY is None:
        return
    if request.headers.get("X-API-Key") != API_KEY:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid API key")

# --------------------------------------------------------------------------------------
# Services
# --------------------------------------------------------------------------------------
@dataclass(frozen=True)
class PackageSummary:
    id: uuid.UUID
    status: PackageStatus
    county_code: str
    permit_type: str
    site_address: Optional[str]

class PermitService:
    def __init__(self, db: Session):
        self.db = db

    def upsert_customer(self, name: str, **kwargs) -> Customer:
        c = self.db.scalar(select(Customer).where(Customer.name == name))
        if c:
            for k, v in kwargs.items():
                setattr(c, k, v)
            self.db.flush()
            return c
        c = Customer(name=name, **kwargs)
        self.db.add(c); self.db.flush()
        return c

    def upsert_contractor(self, company_name: str, **kwargs) -> Contractor:
        ct = self.db.scalar(select(Contractor).where(Contractor.company_name == company_name))
        if ct:
            for k, v in kwargs.items():
                setattr(ct, k, v)
            self.db.flush()
            return ct
        ct = Contractor(company_name=company_name, **kwargs)
        self.db.add(ct); self.db.flush()
        return ct

    def ensure_counties(self, counties: Sequence[str]) -> None:
        existing = {c.code for c in self.db.scalars(select(County)).all()}
        to_add = []
        for name in counties:
            code = name.upper().replace(" ", "-")
            if code not in existing:
                to_add.append(County(code=code, name=name))
        if to_add:
            self.db.bulk_save_objects(to_add)
            self.db.flush()

    def create_template(self, *, county_code: Optional[str], permit_type: str, title: str, items: Sequence[tuple[int, str, bool, Optional[str]]]) -> ChecklistTemplate:
        tpl = ChecklistTemplate(county_code=county_code, permit_type=permit_type, title=title, is_active=True)
        self.db.add(tpl); self.db.flush()
        self.db.bulk_save_objects([
            ChecklistItemTemplate(template_id=tpl.id, sort_order=o, label=lab, required=req, hint=hint)
            for (o, lab, req, hint) in items
        ])
        self.db.flush()
        return tpl

    def get_active_template(self, *, county_code: str, permit_type: str) -> Optional[ChecklistTemplate]:
        tpl = self.db.scalar(
            select(ChecklistTemplate)
            .where(
                ChecklistTemplate.permit_type == permit_type,
                ChecklistTemplate.is_active == True,
                ChecklistTemplate.county_code == county_code,
            )
            .order_by(ChecklistTemplate.version.desc())
        )
        if tpl:
            return tpl
        return self.db.scalar(
            select(ChecklistTemplate)
            .where(
                ChecklistTemplate.permit_type == permit_type,
                ChecklistTemplate.is_active == True,
                ChecklistTemplate.county_code.is_(None),
            )
            .order_by(ChecklistTemplate.version.desc())
        )

    def create_package(self, *, county_code: str, permit_type: str, site_address: Optional[str], customer_id: Optional[int], contractor_id: Optional[int]) -> PermitPackage:
        pkg = PermitPackage(
            county_code=county_code,
            permit_type=permit_type,
            site_address=site_address,
            customer_id=customer_id,
            contractor_id=contractor_id,
            status=PackageStatus.DRAFT,
        )
        self.db.add(pkg); self.db.flush()
        tpl = self.get_active_template(county_code=county_code, permit_type=permit_type)
        if tpl:
            items = [
                PermitPackageTask(package_id=pkg.id, sort_order=i.sort_order, label=i.label, required=i.required)
                for i in tpl.items
            ]
            if items:
                self.db.bulk_save_objects(items)
        self.db.flush()
        return pkg

    def list_packages(self, *, status: Optional[PackageStatus], county: Optional[str], permit_type: Optional[str], limit: int) -> List[PackageSummary]:
        q = select(PermitPackage)
        if status:
            q = q.where(PermitPackage.status == status)
        if county:
            q = q.where(PermitPackage.county_code == county)
        if permit_type:
            q = q.where(PermitPackage.permit_type == permit_type)
        q = q.order_by(PermitPackage.created_at.desc()).limit(min(max(limit, 1), 200))
        rows = self.db.scalars(q).all()
        return [
            PackageSummary(
                id=r.id,
                status=r.status,
                county_code=r.county_code,
                permit_type=r.permit_type,
                site_address=r.site_address,
            ) for r in rows
        ]

    def complete_task(self, *, task_id: int, completed: bool) -> None:
        t = self.db.get(PermitPackageTask, task_id)
        if not t:
            raise HTTPException(status_code=404, detail="Task not found")
        t.completed = completed
        t.completed_at = datetime.utcnow() if completed else None
        self.db.flush()

    def _all_required_tasks_completed(self, pkg_id: uuid.UUID) -> bool:
        total_required = self.db.scalar(
            select(func.count()).select_from(PermitPackageTask).where(
                PermitPackageTask.package_id == pkg_id, PermitPackageTask.required == True
            )
        ) or 0
        if total_required == 0:
            return True
        done_required = self.db.scalar(
            select(func.count()).select_from(PermitPackageTask).where(
                PermitPackageTask.package_id == pkg_id, PermitPackageTask.required == True, PermitPackageTask.completed == True
            )
        ) or 0
        return done_required == total_required

    def change_status(self, *, pkg_id: uuid.UUID, new_status: PackageStatus) -> None:
        pkg = self.db.get(PermitPackage, pkg_id)
        if not pkg:
            raise HTTPException(status_code=404, detail="Package not found")
        if new_status == pkg.status:
            return
        if new_status not in VALID_TRANSITIONS[pkg.status]:
            raise HTTPException(status_code=422, detail=f"Illegal transition {pkg.status} -> {new_status}")
        if new_status in (PackageStatus.APPROVED_FOR_DELIVERY, PackageStatus.DELIVERED_TO_BILLING):
            if not self._all_required_tasks_completed(pkg.id):
                raise HTTPException(status_code=409, detail="Required checklist items incomplete")
        pkg.status = new_status
        pkg.updated_at = datetime.utcnow()
        self.db.flush()

    def ready_for_billing(self, pkg_id: uuid.UUID) -> bool:
        pkg = self.db.get(PermitPackage, pkg_id)
        if not pkg:
            raise HTTPException(status_code=404, detail="Package not found")
        return pkg.status in (PackageStatus.APPROVED_FOR_DELIVERY, PackageStatus.DELIVERED_TO_BILLING) and self._all_required_tasks_completed(pkg.id)

# --------------------------------------------------------------------------------------
# App factory
# --------------------------------------------------------------------------------------

def create_app() -> FastAPI:
    app = FastAPI(title="Permit Package Manager API")

    @app.on_event("startup")
    def _startup():
        Base.metadata.create_all(engine)
        with SessionLocal() as db:
            svc = PermitService(db)
            svc.ensure_counties(FL_COUNTIES)
            existing = db.scalar(
                select(ChecklistTemplate).where(
                    ChecklistTemplate.county_code.is_(None),
                    ChecklistTemplate.permit_type == "Mobile Home",
                    ChecklistTemplate.is_active == True,
                )
            )
            if not existing:
                svc.create_template(county_code=None, permit_type="Mobile Home", title="Mobile Home – Default Florida", items=MH_DEFAULT_ITEMS)
            db.commit()

    @app.middleware("http")
    async def _api_key_mw(request: Request, call_next):
        try:
            await api_key_guard(request)
        except HTTPException as e:
            return JSONResponse(status_code=e.status_code, content={"detail": e.detail})
        return await call_next(request)

    @app.get("/health")
    def health():
        return {"status": "ok"}

    # Customers ------------------------------------------------------------------
    @app.post("/customers", response_model=dict)
    def create_customer(payload: CustomerIn, db: Session = Depends(get_db)):
        svc = PermitService(db)
        c = svc.upsert_customer(payload.name, email=payload.email, phone=payload.phone)
        return {"id": c.id}

    # Contractors ----------------------------------------------------------------
    @app.post("/contractors", response_model=dict)
    def create_contractor(payload: ContractorIn, db: Session = Depends(get_db)):
        svc = PermitService(db)
        ct = svc.upsert_contractor(payload.company_name, contact_name=payload.contact_name, email=payload.email, phone=payload.phone, license_number=payload.license_number)
        return {"id": ct.id}

    # Packages -------------------------------------------------------------------
    @app.get("/packages", response_model=List[PackageOut])
    def list_packages(
        status: Optional[PackageStatus] = Query(None),
        county: Optional[str] = Query(None),
        permit_type: Optional[str] = Query(None),
        limit: int = Query(50, ge=1, le=200),
        db: Session = Depends(get_db),
    ):
        svc = PermitService(db)
        items = svc.list_packages(status=status, county=county, permit_type=permit_type, limit=limit)
        return [PackageOut.model_validate(i.__dict__) for i in items]

    @app.post("/packages", response_model=dict, status_code=201)
    def create_package(payload: PackageIn, db: Session = Depends(get_db)):
        # Validate county exists
        if not db.get(County, payload.county_code.upper().replace(" ", "-")):
            raise HTTPException(status_code=404, detail="Unknown county_code")
        svc = PermitService(db)
        pkg = svc.create_package(
            county_code=payload.county_code.upper().replace(" ", "-"),
            permit_type=payload.permit_type,
            site_address=payload.site_address,
            customer_id=payload.customer_id,
            contractor_id=payload.contractor_id,
        )
        return {"id": str(pkg.id)}

    @app.get("/packages/{pkg_id}", response_model=PackageDetailOut)
    def get_package(pkg_id: uuid.UUID, db: Session = Depends(get_db)):
        pkg = db.get(PermitPackage, pkg_id)
        if not pkg:
            raise HTTPException(status_code=404, detail="Not found")
        tasks = db.scalars(select(PermitPackageTask).where(PermitPackageTask.package_id == pkg_id).order_by(PermitPackageTask.sort_order)).all()
        return PackageDetailOut(
            id=pkg.id,
            status=pkg.status,
            county_code=pkg.county_code,
            permit_type=pkg.permit_type,
            site_address=pkg.site_address,
            tasks=[{"id": t.id, "label": t.label, "required": t.required, "completed": t.completed}] ,
        )

    @app.patch("/packages/{pkg_id}", response_model=dict)
    def update_package(pkg_id: uuid.UUID, payload: PackageUpdate, db: Session = Depends(get_db)):
        svc = PermitService(db)
        if payload.status is not None:
            svc.change_status(pkg_id=pkg_id, new_status=payload.status)
        pkg = db.get(PermitPackage, pkg_id)
        if not pkg:
            raise HTTPException(status_code=404, detail="Not found")
        if payload.due_date is not None:
            pkg.due_date = payload.due_date
        if payload.assigned_to is not None:
            pkg.assigned_to = payload.assigned_to
        db.flush()
        return {"ok": True}

    @app.post("/packages/{pkg_id}/tasks/{task_id}:toggle", response_model=dict)
    def toggle_task(pkg_id: uuid.UUID, task_id: int, body: TaskToggleIn, db: Session = Depends(get_db)):
        t = db.get(PermitPackageTask, task_id)
        if not t or t.package_id != pkg_id:
            raise HTTPException(status_code=404, detail="Task not found")
        PermitService(db).complete_task(task_id=task_id, completed=body.completed)
        return {"ok": True}

    @app.get("/ready-for-billing", response_model=List[PackageOut])
    def ready_for_billing(county: Optional[str] = None, db: Session = Depends(get_db)):
        svc = PermitService(db)
        pkgs = db.scalars(select(PermitPackage)).all()
        ready = [p for p in pkgs if svc.ready_for_billing(p.id) and (county is None or p.county_code == county)]
        ready.sort(key=lambda p: p.created_at or datetime.min, reverse=True)
        return [PackageOut.model_validate(p) for p in ready]

    return app

app = create_app()

# --------------------------------------------------------------------------------------
# Tests
# --------------------------------------------------------------------------------------
import unittest

class APITests(unittest.TestCase):
    def setUp(self):
        os.environ["DATABASE_URL"] = "sqlite+pysqlite:///:memory:"  # isolate DB
        global engine, SessionLocal, app
        engine = create_engine(os.environ["DATABASE_URL"], future=True)
        SessionLocal = sessionmaker(engine, expire_on_commit=False)
        app = create_app()
        self.client = TestClient(app)

    def test_happy_mobile_home_flow(self):
        r = self.client.get("/health"); self.assertEqual(r.status_code, 200)
        c = self.client.post("/customers", json={"name":"Jane Owner","email":"jane@example.com"}).json()["id"]
        k = self.client.post("/contractors", json={"company_name":"ACME Homes","license_number":"LIC1"}).json()["id"]
        pkg = self.client.post("/packages", json={
            "county_code":"Alachua", "permit_type":"Mobile Home", "site_address":"123 Palm", "customer_id":c, "contractor_id":k
        })
        self.assertEqual(pkg.status_code, 201)
        pkg_id = pkg.json()["id"]
        detail = self.client.get(f"/packages/{pkg_id}").json()
        self.assertGreater(len(detail["tasks"]), 5)
        for t in detail["tasks"]:
            if t["required"]:
                self.client.post(f"/packages/{pkg_id}/tasks/{t['id']}:toggle", json={"completed": True})
        self.client.patch(f"/packages/{pkg_id}", json={"status":"In Review"})
        r = self.client.patch(f"/packages/{pkg_id}", json={"status":"Approved for Delivery"})
        self.assertEqual(r.status_code, 200)
        ready = self.client.get("/ready-for-billing").json()
        self.assertTrue(any(p["id"] == pkg_id for p in ready))

    def test_illegal_transition_blocked(self):
        pkg = self.client.post("/packages", json={"county_code":"Broward","permit_type":"Mobile Home"})
        pkg_id = pkg.json()["id"]
        r = self.client.patch(f"/packages/{pkg_id}", json={"status":"Delivered to Billing"})
        self.assertEqual(r.status_code, 422)

if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "test":
        suite = unittest.defaultTestLoader.loadTestsFromTestCase(APITests)
        result = unittest.TextTestRunner(verbosity=2).run(suite)
        raise SystemExit(0 if result.wasSuccessful() else 1)
    import uvicorn
    uvicorn.run("fastapi_permit_manager:app", host="0.0.0.0", port=8080, reload=False)
