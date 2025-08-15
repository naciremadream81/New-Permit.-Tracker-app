import React from 'react';
import { useQuery } from 'react-query';
import { endpoints } from '../services/api';
import { MapPin, FileText, Package } from 'lucide-react';

const Counties = () => {
  const { data: counties = [], isLoading } = useQuery(
    'counties',
    endpoints.getCounties,
    { staleTime: 300000 }
  );

  const { data: packages = [] } = useQuery(
    'packages',
    () => endpoints.getPackages({ limit: 1000 }).then(res => res.data),
    { staleTime: 300000 }
  );

  const { data: templates = [] } = useQuery(
    'templates',
    () => endpoints.getTemplates().then(res => res.data),
    { staleTime: 300000 }
  );

  // Calculate stats for each county
  const countyStats = counties.map(county => {
    const countyPackages = packages.filter(p => p.county_code === county.code);
    const countyTemplates = templates.filter(t => t.county_code === county.code);
    
    return {
      ...county,
      packageCount: countyPackages.length,
      templateCount: countyTemplates.length,
      activePackages: countyPackages.filter(p => p.status !== 'Delivered to Billing').length
    };
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(9)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Florida Counties</h1>
        <p className="text-gray-600 mt-1">
          Overview of all Florida counties and their permit activity
        </p>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card text-center">
          <div className="text-3xl font-bold text-primary-600 mb-2">{counties.length}</div>
          <div className="text-sm text-gray-600">Total Counties</div>
        </div>
        
        <div className="card text-center">
          <div className="text-3xl font-bold text-success-600 mb-2">
            {packages.filter(p => p.status !== 'Delivered to Billing').length}
          </div>
          <div className="text-sm text-gray-600">Active Packages</div>
        </div>
        
        <div className="card text-center">
          <div className="text-3xl font-bold text-warning-600 mb-2">
            {templates.filter(t => t.county_code !== null).length}
          </div>
          <div className="text-sm text-gray-600">County Templates</div>
        </div>
        
        <div className="card text-center">
          <div className="text-3xl font-bold text-purple-600 mb-2">
            {templates.filter(t => t.county_code === null).length}
          </div>
          <div className="text-sm text-gray-600">Statewide Templates</div>
        </div>
      </div>

      {/* Counties Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {countyStats.map((county) => (
          <div key={county.code} className="card hover:shadow-md transition-shadow duration-200">
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className="h-5 w-5 text-primary-600" />
                  <span className="text-sm font-medium text-gray-500">{county.code}</span>
                </div>
                
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {county.name}
                </h3>
                
                <div className="space-y-2 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-gray-400" />
                    <span>{county.packageCount} total packages</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-gray-400" />
                    <span>{county.templateCount} templates</span>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Activity Indicators */}
            <div className="space-y-2">
              {county.activePackages > 0 && (
                <div className="flex items-center justify-between p-2 bg-blue-50 rounded">
                  <span className="text-sm text-blue-700">Active Packages</span>
                  <span className="text-sm font-medium text-blue-700">{county.activePackages}</span>
                </div>
              )}
              
              {county.packageCount === 0 && (
                <div className="text-center p-3 bg-gray-50 rounded">
                  <span className="text-sm text-gray-500">No packages yet</span>
                </div>
              )}
              
              {county.templateCount === 0 && (
                <div className="text-center p-3 bg-yellow-50 rounded">
                  <span className="text-sm text-yellow-700">No templates - using statewide defaults</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* County Activity Table */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">County Activity Summary</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  County
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Code
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Packages
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Active
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Templates
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {countyStats
                .sort((a, b) => b.packageCount - a.packageCount)
                .map((county) => (
                  <tr key={county.code} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{county.name}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-500 font-mono">{county.code}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{county.packageCount}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{county.activePackages}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{county.templateCount}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {county.templateCount > 0 ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Has Templates
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                          Using Defaults
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Regional Information */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Regional Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="font-medium text-gray-900 mb-2">Most Active Counties</h4>
            <div className="space-y-2">
              {countyStats
                .sort((a, b) => b.packageCount - a.packageCount)
                .slice(0, 5)
                .map((county) => (
                  <div key={county.code} className="flex items-center justify-between text-sm">
                    <span className="text-gray-700">{county.name}</span>
                    <span className="font-medium text-gray-900">{county.packageCount} packages</span>
                  </div>
                ))}
            </div>
          </div>
          
          <div>
            <h4 className="font-medium text-gray-900 mb-2">Counties with Custom Templates</h4>
            <div className="space-y-2">
              {countyStats
                .filter(c => c.templateCount > 0)
                .sort((a, b) => b.templateCount - a.templateCount)
                .slice(0, 5)
                .map((county) => (
                  <div key={county.code} className="flex items-center justify-between text-sm">
                    <span className="text-gray-700">{county.name}</span>
                    <span className="font-medium text-gray-900">{county.templateCount} templates</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Counties;
