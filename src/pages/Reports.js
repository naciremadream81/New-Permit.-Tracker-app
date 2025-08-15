import React, { useState } from 'react';
import { useQuery } from 'react-query';
import { toast } from 'react-hot-toast';
import { 
  Download, 
  BarChart3, 
  TrendingUp, 
  Calendar,
  MapPin,
  FileText,
  CheckCircle,
  Clock,
  AlertTriangle
} from 'lucide-react';
import { endpoints, apiHelpers } from '../services/api';
import { format } from 'date-fns';

const Reports = () => {
  const [selectedCounty, setSelectedCounty] = useState('');
  const [dateRange, setDateRange] = useState('30');

  const { data: packages = [], isLoading } = useQuery(
    'packages',
    () => endpoints.getPackages({ limit: 1000 }).then(res => res.data),
    { staleTime: 300000 }
  );

  const { data: counties = [] } = useQuery(
    'counties',
    endpoints.getCounties,
    { staleTime: 300000 }
  );

  // Filter packages based on date range
  const getFilteredPackages = () => {
    if (!dateRange || dateRange === 'all') return packages;
    
    const days = parseInt(dateRange);
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    return packages.filter(pkg => new Date(pkg.created_at) >= cutoffDate);
  };

  const filteredPackages = getFilteredPackages();

  // Calculate statistics
  const stats = {
    total: filteredPackages.length,
    draft: filteredPackages.filter(p => p.status === 'Draft').length,
    inReview: filteredPackages.filter(p => p.status === 'In Review').length,
    corrections: filteredPackages.filter(p => p.status === 'Corrections Needed').length,
    approved: filteredPackages.filter(p => p.status === 'Approved for Delivery').length,
    delivered: filteredPackages.filter(p => p.status === 'Delivered to Billing').length,
    onHold: filteredPackages.filter(p => p.status === 'On Hold').length,
  };

  // County breakdown
  const countyBreakdown = counties.map(county => {
    const countyPackages = filteredPackages.filter(p => p.county_code === county.code);
    return {
      ...county,
      count: countyPackages.length,
      active: countyPackages.filter(p => p.status !== 'Delivered to Billing').length
    };
  }).sort((a, b) => b.count - a.count);

  // Permit type breakdown
  const permitTypeBreakdown = {};
  filteredPackages.forEach(pkg => {
    permitTypeBreakdown[pkg.permit_type] = (permitTypeBreakdown[pkg.permit_type] || 0) + 1;
  });

  // Monthly trend (last 12 months)
  const monthlyTrend = [];
  for (let i = 11; i >= 0; i--) {
    const date = new Date();
    date.setMonth(date.getMonth() - i);
    const monthKey = format(date, 'yyyy-MM');
    const monthPackages = packages.filter(p => {
      const pkgDate = new Date(p.created_at);
      return format(pkgDate, 'yyyy-MM') === monthKey;
    });
    
    monthlyTrend.push({
      month: format(date, 'MMM yyyy'),
      count: monthPackages.length,
      completed: monthPackages.filter(p => p.status === 'Delivered to Billing').length
    });
  }

  // Overdue packages
  const overduePackages = filteredPackages.filter(pkg => {
    if (!pkg.due_date || pkg.status === 'Delivered to Billing') return false;
    return new Date(pkg.due_date) < new Date();
  });

  const handleExportCSV = () => {
    const csvContent = [
      ['ID', 'Status', 'County', 'Permit Type', 'Customer', 'Contractor', 'Site Address', 'Due Date', 'Assigned To', 'Created Date'],
      ...filteredPackages.map(pkg => [
        pkg.id,
        pkg.status,
        pkg.county_code,
        pkg.permit_type,
        pkg.customer_name,
        pkg.contractor_company,
        pkg.site_address || '',
        pkg.due_date || '',
        pkg.assigned_to || '',
        format(new Date(pkg.created_at), 'yyyy-MM-dd')
      ])
    ].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `permit-report-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    
    toast.success('Report exported successfully!');
  };

  const handleExportReadyForBilling = async () => {
    try {
      await apiHelpers.downloadCSV(
        endpoints.getReadyForBilling(selectedCounty),
        `ready-for-billing-${selectedCounty || 'all'}-${format(new Date(), 'yyyy-MM-dd')}.csv`
      );
    } catch (error) {
      toast.error('Failed to export ready for billing report');
    }
  };

  if (isLoading) {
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
          <h1 className="text-3xl font-bold text-gray-900">Reports & Analytics</h1>
          <p className="text-gray-600 mt-1">
            Comprehensive insights into permit package performance and trends
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportReadyForBilling}
            className="btn-success"
          >
            <Download className="h-5 w-5 mr-2" />
            Ready for Billing
          </button>
          <button
            onClick={handleExportCSV}
            className="btn-primary"
          >
            <Download className="h-5 w-5 mr-2" />
            Export All Data
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              County Filter
            </label>
            <select
              value={selectedCounty}
              onChange={(e) => setSelectedCounty(e.target.value)}
              className="select"
            >
              <option value="">All Counties</option>
              {counties.map(county => (
                <option key={county.code} value={county.code}>
                  {county.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Date Range
            </label>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="select"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="365">Last year</option>
              <option value="all">All time</option>
            </select>
          </div>

          <div className="flex items-end">
            <div className="text-sm text-gray-600">
              Showing {filteredPackages.length} packages
            </div>
          </div>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card text-center">
          <div className="text-3xl font-bold text-primary-600 mb-2">{stats.total}</div>
          <div className="text-sm text-gray-600">Total Packages</div>
        </div>
        
        <div className="card text-center">
          <div className="text-3xl font-bold text-success-600 mb-2">{stats.delivered}</div>
          <div className="text-sm text-gray-600">Completed</div>
        </div>
        
        <div className="card text-center">
          <div className="text-3xl font-bold text-warning-600 mb-2">{stats.inReview + stats.approved}</div>
          <div className="text-sm text-gray-600">In Progress</div>
        </div>
        
        <div className="card text-center">
          <div className="text-3xl font-bold text-danger-600 mb-2">{overduePackages.length}</div>
          <div className="text-sm text-gray-600">Overdue</div>
        </div>
      </div>

      {/* Status Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Status Distribution</h3>
          <div className="space-y-3">
            {Object.entries(stats).map(([key, value]) => {
              if (key === 'total') return null;
              const percentage = stats.total > 0 ? Math.round((value / stats.total) * 100) : 0;
              const statusConfig = {
                draft: { label: 'Draft', color: 'bg-gray-500', icon: Clock },
                inReview: { label: 'In Review', color: 'bg-blue-500', icon: Clock },
                corrections: { label: 'Corrections', color: 'bg-warning-500', icon: AlertTriangle },
                approved: { label: 'Approved', color: 'bg-success-500', icon: CheckCircle },
                delivered: { label: 'Delivered', color: 'bg-purple-500', icon: CheckCircle },
                onHold: { label: 'On Hold', color: 'bg-red-500', icon: AlertTriangle }
              };
              const config = statusConfig[key];
              if (!config) return null;
              
              return (
                <div key={key} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <config.icon className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">{config.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">{value}</span>
                    <span className="text-sm text-gray-500">({percentage}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Counties</h3>
          <div className="space-y-3">
            {countyBreakdown.slice(0, 8).map((county) => (
              <div key={county.code} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-gray-400" />
                  <span className="text-sm text-gray-600">{county.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-900">{county.count}</span>
                  <span className="text-sm text-gray-500">({county.active} active)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Permit Type Analysis */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Permit Type Distribution</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(permitTypeBreakdown)
            .sort(([,a], [,b]) => b - a)
            .map(([type, count]) => {
              const percentage = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
              return (
                <div key={type} className="p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <FileText className="h-5 w-5 text-primary-600" />
                    <span className="font-medium text-gray-900">{type}</span>
                  </div>
                  <div className="text-2xl font-bold text-gray-900">{count}</div>
                  <div className="text-sm text-gray-600">{percentage}% of total</div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Monthly Trend */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Monthly Package Creation Trend</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Month
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  New Packages
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Completed
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Completion Rate
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {monthlyTrend.map((month) => (
                <tr key={month.month} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">{month.month}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{month.count}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{month.completed}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {month.count > 0 ? Math.round((month.completed / month.count) * 100) : 0}%
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Overdue Packages Alert */}
      {overduePackages.length > 0 && (
        <div className="card border-l-4 border-warning-500 bg-warning-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <AlertTriangle className="h-6 w-6 text-warning-600 mr-3" />
              <div>
                <h3 className="text-lg font-semibold text-warning-800">
                  {overduePackages.length} Overdue Package{overduePackages.length !== 1 ? 's' : ''}
                </h3>
                <p className="text-warning-700">
                  These packages have passed their due date and require immediate attention.
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                const csvContent = [
                  ['ID', 'County', 'Permit Type', 'Customer', 'Contractor', 'Due Date', 'Days Overdue'],
                  ...overduePackages.map(pkg => {
                    const daysOverdue = Math.ceil((new Date() - new Date(pkg.due_date)) / (1000 * 60 * 60 * 24));
                    return [
                      pkg.id,
                      pkg.county_code,
                      pkg.permit_type,
                      pkg.customer_name,
                      pkg.contractor_company,
                      pkg.due_date,
                      daysOverdue
                    ];
                  })
                ].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
                
                const blob = new Blob([csvContent], { type: 'text/csv' });
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `overdue-packages-${format(new Date(), 'yyyy-MM-dd')}.csv`;
                a.click();
                window.URL.revokeObjectURL(url);
                
                toast.success('Overdue packages exported!');
              }}
              className="btn-warning btn-sm"
            >
              <Download className="h-4 w-4 mr-2" />
              Export Overdue
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Reports;
