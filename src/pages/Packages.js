import React, { useState, useMemo } from 'react';
import { useQuery } from 'react-query';
import { Link } from 'react-router-dom';
import { 
  Plus, 
  Search, 
  Filter, 
  Grid3X3, 
  List, 
  Download,
  RefreshCw,
  Package
} from 'lucide-react';
import { endpoints } from '../services/api';
import PackageCard from '../components/PackageCard';
import StatusBadge from '../components/StatusBadge';
import { cn } from '../utils/cn';

const Packages = () => {
  const [viewMode, setViewMode] = useState('grid');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [countyFilter, setCountyFilter] = useState('');
  const [permitTypeFilter, setPermitTypeFilter] = useState('');

  const { data: packages = [], isLoading, refetch } = useQuery(
    'packages',
    () => endpoints.getPackages({ limit: 1000 }).then(res => res.data),
    { staleTime: 30000 }
  );

  const { data: counties = [] } = useQuery(
    'counties',
    endpoints.getCounties,
    { staleTime: 300000 }
  );

  // Get unique permit types from packages
  const permitTypes = useMemo(() => {
    const types = [...new Set(packages.map(p => p.permit_type))];
    return types.sort();
  }, [packages]);

  // Filter packages based on search and filters
  const filteredPackages = useMemo(() => {
    return packages.filter(pkg => {
      const matchesSearch = searchTerm === '' || 
        pkg.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        pkg.contractor_company?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        pkg.site_address?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        pkg.accela_record_id?.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesStatus = statusFilter === '' || pkg.status === statusFilter;
      const matchesCounty = countyFilter === '' || pkg.county_code === countyFilter;
      const matchesPermitType = permitTypeFilter === '' || pkg.permit_type === permitTypeFilter;
      
      return matchesSearch && matchesStatus && matchesCounty && matchesPermitType;
    });
  }, [packages, searchTerm, statusFilter, countyFilter, permitTypeFilter]);

  const statusOptions = [
    'Draft',
    'In Review',
    'Corrections Needed',
    'Approved for Delivery',
    'Delivered to Billing',
    'On Hold'
  ];

  const clearFilters = () => {
    setSearchTerm('');
    setStatusFilter('');
    setCountyFilter('');
    setPermitTypeFilter('');
  };

  const hasActiveFilters = searchTerm || statusFilter || countyFilter || permitTypeFilter;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-64 bg-gray-200 rounded"></div>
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
          <h1 className="text-3xl font-bold text-gray-900">Permit Packages</h1>
          <p className="text-gray-600 mt-1">
            Manage and track all permit packages
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => refetch()}
            className="btn-secondary"
            title="Refresh data"
          >
            <RefreshCw className="h-5 w-5" />
          </button>
          <Link to="/packages/new" className="btn-primary">
            <Plus className="h-5 w-5 mr-2" />
            New Package
          </Link>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="card">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Search */}
          <div className="lg:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Search
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by customer, contractor, address, or Accela ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input pl-10"
              />
            </div>
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="select"
            >
              <option value="">All Statuses</option>
              {statusOptions.map(status => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </div>

          {/* County Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              County
            </label>
            <select
              value={countyFilter}
              onChange={(e) => setCountyFilter(e.target.value)}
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

          {/* Permit Type Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Permit Type
            </label>
            <select
              value={permitTypeFilter}
              onChange={(e) => setPermitTypeFilter(e.target.value)}
              className="select"
            >
              <option value="">All Types</option>
              {permitTypes.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Actions */}
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-gray-400" />
            <span className="text-sm text-gray-600">
              {filteredPackages.length} of {packages.length} packages
            </span>
          </div>
          
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Clear all filters
            </button>
          )}
        </div>
      </div>

      {/* View Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('grid')}
            className={cn(
              "p-2 rounded-md",
              viewMode === 'grid' 
                ? "bg-primary-100 text-primary-700" 
                : "text-gray-400 hover:text-gray-600"
            )}
          >
            <Grid3X3 className="h-5 w-5" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={cn(
              "p-2 rounded-md",
              viewMode === 'list' 
                ? "bg-primary-100 text-primary-700" 
                : "text-gray-400 hover:text-gray-600"
            )}
          >
            <List className="h-5 w-5" />
          </button>
        </div>

        {/* Export Options */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              // Export filtered packages to CSV
              const csvContent = [
                ['ID', 'Status', 'County', 'Permit Type', 'Customer', 'Contractor', 'Site Address', 'Due Date', 'Assigned To'],
                ...filteredPackages.map(pkg => [
                  pkg.id,
                  pkg.status,
                  pkg.county_code,
                  pkg.permit_type,
                  pkg.customer_name,
                  pkg.contractor_company,
                  pkg.site_address || '',
                  pkg.due_date || '',
                  pkg.assigned_to || ''
                ])
              ].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
              
              const blob = new Blob([csvContent], { type: 'text/csv' });
              const url = window.URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `permit-packages-${new Date().toISOString().split('T')[0]}.csv`;
              a.click();
              window.URL.revokeObjectURL(url);
            }}
            className="btn-secondary btn-sm"
          >
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Packages Grid/List */}
      {filteredPackages.length === 0 ? (
        <div className="card text-center py-12">
          <Package className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No packages found</h3>
          <p className="text-gray-500 mb-6">
            {hasActiveFilters 
              ? 'Try adjusting your filters or search terms.'
              : 'Get started by creating your first permit package.'
            }
          </p>
          {!hasActiveFilters && (
            <Link to="/packages/new" className="btn-primary">
              <Plus className="h-5 w-5 mr-2" />
              Create Package
            </Link>
          )}
        </div>
      ) : (
        <div className={
          viewMode === 'grid' 
            ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            : "space-y-4"
        }>
          {filteredPackages.map((pkg) => (
            viewMode === 'grid' ? (
              <PackageCard key={pkg.id} package={pkg} />
            ) : (
              <div key={pkg.id} className="card hover:shadow-md transition-shadow duration-200">
                <Link to={`/packages/${pkg.id}`} className="block">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <StatusBadge status={pkg.status} />
                        <span className="text-sm text-gray-500">#{pkg.id}</span>
                        {pkg.accela_record_id && (
                          <span className="text-sm text-gray-500">
                            Accela: {pkg.accela_record_id}
                          </span>
                        )}
                      </div>
                      
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">
                        {pkg.permit_type} Permit - {pkg.county_code}
                      </h3>
                      
                      <div className="grid grid-cols-2 gap-4 text-sm text-gray-600">
                        <div>
                          <span className="font-medium">Customer:</span> {pkg.customer_name}
                        </div>
                        <div>
                          <span className="font-medium">Contractor:</span> {pkg.contractor_company}
                        </div>
                        {pkg.site_address && (
                          <div className="col-span-2">
                            <span className="font-medium">Site:</span> {pkg.site_address}
                          </div>
                        )}
                        {pkg.due_date && (
                          <div>
                            <span className="font-medium">Due:</span> {pkg.due_date}
                          </div>
                        )}
                        {pkg.assigned_to && (
                          <div>
                            <span className="font-medium">Assigned:</span> {pkg.assigned_to}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="text-right">
                      <div className="text-sm text-gray-500 mb-2">Progress</div>
                      <div className="text-lg font-semibold text-gray-900">
                        {pkg.tasks?.filter(t => t.completed).length || 0}/{pkg.tasks?.length || 0}
                      </div>
                    </div>
                  </div>
                </Link>
              </div>
            )
          ))}
        </div>
      )}
    </div>
  );
};

export default Packages;
