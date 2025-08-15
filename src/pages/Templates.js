import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { toast } from 'react-hot-toast';
import { 
  Plus, 
  Copy, 
  Edit, 
  Trash2, 
  Eye,
  FileText,
  MapPin,
  Settings
} from 'lucide-react';
import { endpoints } from '../services/api';
import { cn } from '../utils/cn';

const Templates = () => {
  const queryClient = useQueryClient();
  const [selectedCounty, setSelectedCounty] = useState('*');
  const [selectedPermitType, setSelectedPermitType] = useState('');

  const { data: templates = [], isLoading } = useQuery(
    'templates',
    () => endpoints.getTemplates().then(res => res.data),
    { staleTime: 300000 }
  );

  const { data: counties = [] } = useQuery(
    'counties',
    endpoints.getCounties,
    { staleTime: 300000 }
  );

  const cloneTemplateMutation = useMutation(
    endpoints.cloneTemplate,
    {
      onSuccess: () => {
        toast.success('Template cloned successfully!');
        queryClient.invalidateQueries('templates');
      },
      onError: (error) => {
        toast.error('Failed to clone template. Please try again.');
        console.error('Clone template error:', error);
      }
    }
  );

  // Get unique permit types from templates
  const permitTypes = [...new Set(templates.map(t => t.permit_type))].sort();

  // Filter templates based on selection
  const filteredTemplates = templates.filter(template => {
    if (selectedCounty === '*') {
      return template.county_code === null; // Statewide templates only
    }
    if (selectedCounty) {
      return template.county_code === selectedCounty;
    }
    if (selectedPermitType) {
      return template.permit_type === selectedPermitType;
    }
    return true;
  });

  const handleCloneTemplate = async (template) => {
    const targetCounty = prompt(
      `Enter target county code for cloning "${template.title}":\n\nAvailable counties:\n${counties.map(c => `${c.code}: ${c.name}`).join('\n')}`
    );
    
    if (!targetCounty) return;
    
    if (!counties.find(c => c.code === targetCounty)) {
      toast.error('Invalid county code. Please try again.');
      return;
    }

    try {
      await cloneTemplateMutation.mutateAsync({
        source_county_code: template.county_code,
        target_county_code: targetCounty,
        permit_type: template.permit_type,
        new_version: 1,
        title: `${template.permit_type} – ${targetCounty} v1`
      });
    } catch (error) {
      // Error is handled by the mutation
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-48 bg-gray-200 rounded"></div>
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
          <h1 className="text-3xl font-bold text-gray-900">Checklist Templates</h1>
          <p className="text-gray-600 mt-1">
            Manage checklist templates for different permit types and counties
          </p>
        </div>
        <button className="btn-primary">
          <Plus className="h-5 w-5 mr-2" />
          New Template
        </button>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              County
            </label>
            <select
              value={selectedCounty}
              onChange={(e) => setSelectedCounty(e.target.value)}
              className="select"
            >
              <option value="*">Statewide Templates</option>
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
              Permit Type
            </label>
            <select
              value={selectedPermitType}
              onChange={(e) => setSelectedPermitType(e.target.value)}
              className="select"
            >
              <option value="">All Types</option>
              {permitTypes.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={() => {
                setSelectedCounty('*');
                setSelectedPermitType('');
              }}
              className="btn-secondary"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Templates Grid */}
      {filteredTemplates.length === 0 ? (
        <div className="card text-center py-12">
          <FileText className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No templates found</h3>
          <p className="text-gray-500 mb-6">
            {selectedCounty || selectedPermitType 
              ? 'Try adjusting your filters.'
              : 'Get started by creating your first checklist template.'
            }
          </p>
          <button className="btn-primary">
            <Plus className="h-5 w-5 mr-2" />
            Create Template
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTemplates.map((template) => (
            <div key={template.id} className="card hover:shadow-md transition-shadow duration-200">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={cn(
                      "badge",
                      template.county_code ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-800"
                    )}>
                      {template.county_code ? template.county_code : 'Statewide'}
                    </span>
                    <span className="text-sm text-gray-500">v{template.version}</span>
                  </div>
                  
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    {template.title}
                  </h3>
                  
                  <div className="space-y-2 text-sm text-gray-600">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-gray-400" />
                      <span>{template.permit_type}</span>
                    </div>
                    
                    {template.county_code && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-gray-400" />
                        <span>{counties.find(c => c.code === template.county_code)?.name || template.county_code}</span>
                      </div>
                    )}
                    
                    <div className="flex items-center gap-2">
                      <Settings className="h-4 w-4 text-gray-400" />
                      <span>{template.is_active ? 'Active' : 'Inactive'}</span>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Template Stats */}
              <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Items:</span>
                  <span className="font-medium text-gray-900">{template.items?.length || 0}</span>
                </div>
                <div className="flex items-center justify-between text-sm mt-1">
                  <span className="text-gray-600">Required:</span>
                  <span className="font-medium text-gray-900">
                    {template.items?.filter(item => item.required).length || 0}
                  </span>
                </div>
              </div>
              
              {/* Actions */}
              <div className="flex items-center gap-2 pt-4 border-t border-gray-200">
                <button
                  onClick={() => handleCloneTemplate(template)}
                  className="btn-secondary btn-sm flex-1"
                  disabled={cloneTemplateMutation.isLoading}
                  title="Clone to another county"
                >
                  <Copy className="h-4 w-4 mr-1" />
                  Clone
                </button>
                
                <button
                  className="btn-secondary btn-sm"
                  title="View template details"
                >
                  <Eye className="h-4 w-4" />
                </button>
                
                <button
                  className="btn-secondary btn-sm"
                  title="Edit template"
                >
                  <Edit className="h-4 w-4" />
                </button>
                
                <button
                  className="btn-secondary btn-sm text-red-600 hover:text-red-700"
                  title="Delete template"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Summary Stats */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Template Summary</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="text-center p-4 bg-blue-50 rounded-lg">
            <div className="text-2xl font-bold text-blue-600">{templates.length}</div>
            <div className="text-sm text-blue-600">Total Templates</div>
          </div>
          
          <div className="text-center p-4 bg-green-50 rounded-lg">
            <div className="text-2xl font-bold text-green-600">
              {templates.filter(t => t.county_code === null).length}
            </div>
            <div className="text-sm text-green-600">Statewide</div>
          </div>
          
          <div className="text-center p-4 bg-purple-50 rounded-lg">
            <div className="text-2xl font-bold text-purple-600">
              {templates.filter(t => t.county_code !== null).length}
            </div>
            <div className="text-sm text-purple-600">County-Specific</div>
          </div>
          
          <div className="text-center p-4 bg-orange-50 rounded-lg">
            <div className="text-2xl font-bold text-orange-600">
              {permitTypes.length}
            </div>
            <div className="text-sm text-orange-600">Permit Types</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Templates;
