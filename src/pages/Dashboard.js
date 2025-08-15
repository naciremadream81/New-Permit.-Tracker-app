import React from 'react';
import { useQuery } from 'react-query';
import { Link } from 'react-router-dom';
import { 
  Plus, 
  Package, 
  CheckCircle, 
  Clock, 
  AlertTriangle,
  TrendingUp,
  MapPin,
  FileText
} from 'lucide-react';
import { endpoints } from '../services/api';
import PackageCard from '../components/PackageCard';
import { cn } from '../utils/cn';

const Dashboard = () => {
  const { data: packages = [], isLoading: packagesLoading } = useQuery(
    'packages',
    () => endpoints.getPackages({ limit: 100 }).then(res => res.data),
    { staleTime: 30000 }
  );

  const { data: counties = [], isLoading: countiesLoading } = useQuery(
    'counties',
    endpoints.getCounties,
    { staleTime: 300000 }
  );

  const { data: templates = [], isLoading: templatesLoading } = useQuery(
    'templates',
    () => endpoints.getTemplates().then(res => res.data),
    { staleTime: 300000 }
  );

  // Calculate statistics
  const stats = {
    total: packages.length,
    draft: packages.filter(p => p.status === 'Draft').length,
    inReview: packages.filter(p => p.status === 'In Review').length,
    corrections: packages.filter(p => p.status === 'Corrections Needed').length,
    approved: packages.filter(p => p.status === 'Approved for Delivery').length,
    delivered: packages.filter(p => p.status === 'Delivered to Billing').length,
    onHold: packages.filter(p => p.status === 'On Hold').length,
  };

  const recentPackages = packages.slice(0, 6);
  const overduePackages = packages.filter(p => {
    if (!p.due_date) return false;
    return new Date(p.due_date) < new Date() && p.status !== 'Delivered to Billing';
  });

  const StatCard = ({ title, value, icon: Icon, color, trend }) => (
    <div className="card">
      <div className="flex items-center">
        <div className={cn(
          "flex-shrink-0 p-3 rounded-lg",
          `bg-${color}-100 text-${color}-600`
        )}>
          <Icon className="h-6 w-6" />
        </div>
        <div className="ml-4">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-semibold text-gray-900">{value}</p>
          {trend && (
            <div className="flex items-center text-sm">
              <TrendingUp className="h-4 w-4 text-success-500 mr-1" />
              <span className="text-success-600">{trend}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (packagesLoading || countiesLoading || templatesLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-24 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">
            Overview of your permit packages and workflow status
          </p>
        </div>
        <Link
          to="/packages/new"
          className="btn-primary"
        >
          <Plus className="h-5 w-5 mr-2" />
          New Package
        </Link>
      </div>

      {/* Statistics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Packages"
          value={stats.total}
          icon={Package}
          color="primary"
        />
        <StatCard
          title="In Review"
          value={stats.inReview}
          icon={Clock}
          color="warning"
        />
        <StatCard
          title="Approved"
          value={stats.approved}
          icon={CheckCircle}
          color="success"
        />
        <StatCard
          title="Corrections"
          value={stats.corrections}
          icon={AlertTriangle}
          color="danger"
        />
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Status Breakdown</h3>
          <div className="space-y-3">
            {Object.entries(stats).map(([key, value]) => {
              if (key === 'total') return null;
              const statusLabels = {
                draft: 'Draft',
                inReview: 'In Review',
                corrections: 'Corrections',
                approved: 'Approved',
                delivered: 'Delivered',
                onHold: 'On Hold'
              };
              return (
                <div key={key} className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">{statusLabels[key]}</span>
                  <span className="text-sm font-medium text-gray-900">{value}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">System Info</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Counties</span>
              <span className="text-sm font-medium text-gray-900">{counties.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Templates</span>
              <span className="text-sm font-medium text-gray-900">{templates.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Overdue</span>
              <span className="text-sm font-medium text-gray-900">{overduePackages.length}</span>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
          <div className="space-y-3">
            <Link
              to="/packages/new"
              className="flex items-center text-sm text-primary-600 hover:text-primary-700"
            >
              <Plus className="h-4 w-4 mr-2" />
              Create New Package
            </Link>
            <Link
              to="/templates"
              className="flex items-center text-sm text-primary-600 hover:text-primary-700"
            >
              <FileText className="h-4 w-4 mr-2" />
              Manage Templates
            </Link>
            <Link
              to="/counties"
              className="flex items-center text-sm text-primary-600 hover:text-primary-700"
            >
              <MapPin className="h-4 w-4 mr-2" />
              View Counties
            </Link>
            <Link
              to="/reports"
              className="flex items-center text-sm text-primary-600 hover:text-primary-700"
            >
              <TrendingUp className="h-4 w-4 mr-2" />
              Generate Reports
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Packages */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-gray-900">Recent Packages</h3>
          <Link
            to="/packages"
            className="text-sm text-primary-600 hover:text-primary-700"
          >
            View All →
          </Link>
        </div>
        
        {recentPackages.length === 0 ? (
          <div className="text-center py-8">
            <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">No packages created yet</p>
            <Link to="/packages/new" className="btn-primary mt-4">
              Create Your First Package
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {recentPackages.map((pkg) => (
              <PackageCard key={pkg.id} package={pkg} />
            ))}
          </div>
        )}
      </div>

      {/* Overdue Packages Alert */}
      {overduePackages.length > 0 && (
        <div className="card border-l-4 border-warning-500 bg-warning-50">
          <div className="flex items-center">
            <AlertTriangle className="h-6 w-6 text-warning-600 mr-3" />
            <div>
              <h3 className="text-lg font-semibold text-warning-800">
                {overduePackages.length} Overdue Package{overduePackages.length !== 1 ? 's' : ''}
              </h3>
              <p className="text-warning-700">
                These packages have passed their due date and require attention.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
