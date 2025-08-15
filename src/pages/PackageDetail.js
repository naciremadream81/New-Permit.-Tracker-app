import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { toast } from 'react-hot-toast';
import { 
  ArrowLeft, 
  Edit, 
  CheckCircle, 
  Clock, 
  AlertTriangle,
  MapPin,
  User,
  Building,
  Calendar,
  FileText,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { format } from 'date-fns';
import { endpoints } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { cn } from '../utils/cn';

const PackageDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [expandedSections, setExpandedSections] = useState({
    customer: true,
    contractor: true,
    tasks: true,
    history: false
  });

  const { data: pkg, isLoading, error } = useQuery(
    ['package', id],
    () => endpoints.getPackage(id).then(res => res.data),
    { staleTime: 30000 }
  );

  const updateStatusMutation = useMutation(
    (newStatus) => endpoints.updatePackageStatus(id, newStatus),
    {
      onSuccess: () => {
        toast.success('Status updated successfully!');
        queryClient.invalidateQueries(['package', id]);
        queryClient.invalidateQueries('packages');
      },
      onError: (error) => {
        toast.error('Failed to update status. Please try again.');
        console.error('Status update error:', error);
      }
    }
  );

  const toggleTaskMutation = useMutation(
    ({ taskId, completed }) => endpoints.toggleTask(id, taskId),
    {
      onSuccess: () => {
        toast.success('Task updated successfully!');
        queryClient.invalidateQueries(['package', id]);
        queryClient.invalidateQueries('packages');
      },
      onError: (error) => {
        toast.error('Failed to update task. Please try again.');
        console.error('Task update error:', error);
      }
    }
  );

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const handleStatusChange = async (newStatus) => {
    if (newStatus === pkg?.status) return;
    
    try {
      await updateStatusMutation.mutateAsync(newStatus);
    } catch (error) {
      // Error is handled by the mutation
    }
  };

  const handleTaskToggle = async (taskId, completed) => {
    try {
      await toggleTaskMutation.mutateAsync({ taskId, completed });
    } catch (error) {
      // Error is handled by the mutation
    }
  };

  const getNextValidStatuses = (currentStatus) => {
    const transitions = {
      'Draft': ['In Review', 'On Hold'],
      'In Review': ['Corrections Needed', 'Approved for Delivery', 'On Hold'],
      'Corrections Needed': ['In Review', 'On Hold'],
      'Approved for Delivery': ['Delivered to Billing', 'On Hold'],
      'Delivered to Billing': [],
      'On Hold': ['Draft', 'In Review', 'Corrections Needed', 'Approved for Delivery']
    };
    return transitions[currentStatus] || [];
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="space-y-4">
            <div className="h-32 bg-gray-200 rounded"></div>
            <div className="h-64 bg-gray-200 rounded"></div>
            <div className="h-48 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="h-16 w-16 text-red-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">Package not found</h3>
        <p className="text-gray-500 mb-6">The package you're looking for doesn't exist or has been removed.</p>
        <button
          onClick={() => navigate('/packages')}
          className="btn-primary"
        >
          Back to Packages
        </button>
      </div>
    );
  }

  const nextValidStatuses = getNextValidStatuses(pkg.status);
  const completedTasks = pkg.tasks?.filter(task => task.completed).length || 0;
  const totalTasks = pkg.tasks?.length || 0;
  const progressPercentage = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="btn-secondary"
        >
          <ArrowLeft className="h-5 w-5 mr-2" />
          Back
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <StatusBadge status={pkg.status} size="lg" showIcon />
            <span className="text-sm text-gray-500">#{pkg.id}</span>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">
            {pkg.permit_type} Permit - {pkg.county_code}
          </h1>
          {pkg.site_address && (
            <p className="text-gray-600 mt-1">
              <MapPin className="inline h-4 w-4 mr-1" />
              {pkg.site_address}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate(`/packages/${id}/edit`)}
            className="btn-secondary"
          >
            <Edit className="h-5 w-5 mr-2" />
            Edit
          </button>
        </div>
      </div>

      {/* Status Management */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Status Management</h2>
        <div className="flex items-center gap-4 mb-4">
          <span className="text-sm font-medium text-gray-700">Current Status:</span>
          <StatusBadge status={pkg.status} size="lg" />
        </div>
        
        {nextValidStatuses.length > 0 && (
          <div>
            <span className="text-sm font-medium text-gray-700 mb-2 block">Change Status:</span>
            <div className="flex flex-wrap gap-2">
              {nextValidStatuses.map(status => (
                <button
                  key={status}
                  onClick={() => handleStatusChange(status)}
                  className="btn-secondary btn-sm"
                  disabled={updateStatusMutation.isLoading}
                >
                  {updateStatusMutation.isLoading ? 'Updating...' : status}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Progress Overview */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Checklist Progress</h2>
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-600">Overall Progress</span>
          <span className="text-sm font-medium text-gray-900">
            {completedTasks} of {totalTasks} tasks completed
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
          <div
            className={cn(
              "h-3 rounded-full transition-all duration-300",
              progressPercentage === 100 ? "bg-success-500" : "bg-primary-500"
            )}
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
        <div className="text-sm text-gray-600">
          {progressPercentage === 100 ? (
            <span className="text-success-600 font-medium">✓ All tasks completed!</span>
          ) : (
            <span>{Math.round(progressPercentage)}% complete</span>
          )}
        </div>
      </div>

      {/* Package Information */}
      <div className="card">
        <div 
          className="flex items-center justify-between cursor-pointer"
          onClick={() => toggleSection('package')}
        >
          <h2 className="text-lg font-semibold text-gray-900">Package Information</h2>
          {expandedSections.package ? (
            <ChevronDown className="h-5 w-5 text-gray-400" />
          ) : (
            <ChevronRight className="h-5 w-5 text-gray-400" />
          )}
        </div>
        
        {expandedSections.package && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <span className="text-sm font-medium text-gray-700">County:</span>
              <p className="text-gray-900">{pkg.county_code}</p>
            </div>
            <div>
              <span className="text-sm font-medium text-gray-700">Permit Type:</span>
              <p className="text-gray-900">{pkg.permit_type}</p>
            </div>
            {pkg.accela_record_id && (
              <div>
                <span className="text-sm font-medium text-gray-700">Accela Record ID:</span>
                <p className="text-gray-900 font-mono">{pkg.accela_record_id}</p>
              </div>
            )}
            {pkg.parcel_apn && (
              <div>
                <span className="text-sm font-medium text-gray-700">Parcel/APN:</span>
                <p className="text-gray-900">{pkg.parcel_apn}</p>
              </div>
            )}
            {pkg.jurisdiction && (
              <div>
                <span className="text-sm font-medium text-gray-700">Jurisdiction:</span>
                <p className="text-gray-900">{pkg.jurisdiction}</p>
              </div>
            )}
            {pkg.due_date && (
              <div>
                <span className="text-sm font-medium text-gray-700">Due Date:</span>
                <p className="text-gray-900">{format(new Date(pkg.due_date), 'MMM dd, yyyy')}</p>
              </div>
            )}
            {pkg.assigned_to && (
              <div>
                <span className="text-sm font-medium text-gray-700">Assigned To:</span>
                <p className="text-gray-900">{pkg.assigned_to}</p>
              </div>
            )}
            <div>
              <span className="text-sm font-medium text-gray-700">Created:</span>
              <p className="text-gray-900">{format(new Date(pkg.created_at), 'MMM dd, yyyy HH:mm')}</p>
            </div>
            <div>
              <span className="text-sm font-medium text-gray-700">Last Updated:</span>
              <p className="text-gray-900">{format(new Date(pkg.updated_at), 'MMM dd, yyyy HH:mm')}</p>
            </div>
          </div>
        )}
      </div>

      {/* Customer Information */}
      <div className="card">
        <div 
          className="flex items-center justify-between cursor-pointer"
          onClick={() => toggleSection('customer')}
        >
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary-600" />
            <h2 className="text-lg font-semibold text-gray-900">Customer Information</h2>
          </div>
          {expandedSections.customer ? (
            <ChevronDown className="h-5 w-5 text-gray-400" />
          ) : (
            <ChevronRight className="h-5 w-5 text-gray-400" />
          )}
        </div>
        
        {expandedSections.customer && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <span className="text-sm font-medium text-gray-700">Name:</span>
              <p className="text-gray-900">{pkg.customer_name}</p>
            </div>
            {pkg.customer?.email && (
              <div>
                <span className="text-sm font-medium text-gray-700">Email:</span>
                <p className="text-gray-900">{pkg.customer.email}</p>
              </div>
            )}
            {pkg.customer?.phone && (
              <div>
                <span className="text-sm font-medium text-gray-700">Phone:</span>
                <p className="text-gray-900">{pkg.customer.phone}</p>
              </div>
            )}
            {pkg.customer?.address1 && (
              <div className="md:col-span-2">
                <span className="text-sm font-medium text-gray-700">Address:</span>
                <p className="text-gray-900">
                  {pkg.customer.address1}
                  {pkg.customer.city && `, ${pkg.customer.city}`}
                  {pkg.customer.state && `, ${pkg.customer.state}`}
                  {pkg.customer.zip && ` ${pkg.customer.zip}`}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Contractor Information */}
      <div className="card">
        <div 
          className="flex items-center justify-between cursor-pointer"
          onClick={() => toggleSection('contractor')}
        >
          <div className="flex items-center gap-2">
            <Building className="h-5 w-5 text-primary-600" />
            <h2 className="text-lg font-semibold text-gray-900">Contractor Information</h2>
          </div>
          {expandedSections.contractor ? (
            <ChevronDown className="h-5 w-5 text-gray-400" />
          ) : (
            <ChevronRight className="h-5 w-5 text-gray-400" />
          )}
        </div>
        
        {expandedSections.contractor && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <span className="text-sm font-medium text-gray-700">Company:</span>
              <p className="text-gray-900">{pkg.contractor_company}</p>
            </div>
            {pkg.contractor?.contact_name && (
              <div>
                <span className="text-sm font-medium text-gray-700">Contact:</span>
                <p className="text-gray-900">{pkg.contractor.contact_name}</p>
              </div>
            )}
            {pkg.contractor?.email && (
              <div>
                <span className="text-sm font-medium text-gray-700">Email:</span>
                <p className="text-gray-900">{pkg.contractor.email}</p>
              </div>
            )}
            {pkg.contractor?.phone && (
              <div>
                <span className="text-sm font-medium text-gray-700">Phone:</span>
                <p className="text-gray-900">{pkg.contractor.phone}</p>
              </div>
            )}
            {pkg.contractor?.license_number && (
              <div>
                <span className="text-sm font-medium text-gray-700">License:</span>
                <p className="text-gray-900">{pkg.contractor.license_number}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tasks Checklist */}
      <div className="card">
        <div 
          className="flex items-center justify-between cursor-pointer"
          onClick={() => toggleSection('tasks')}
        >
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-primary-600" />
            <h2 className="text-lg font-semibold text-gray-900">Checklist Tasks</h2>
          </div>
          {expandedSections.tasks ? (
            <ChevronDown className="h-5 w-5 text-gray-400" />
          ) : (
            <ChevronRight className="h-5 w-5 text-gray-400" />
          )}
        </div>
        
        {expandedSections.tasks && (
          <div className="mt-4 space-y-3">
            {pkg.tasks?.map((task) => (
              <div
                key={task.id}
                className={cn(
                  "flex items-center gap-3 p-3 rounded-lg border",
                  task.completed 
                    ? "bg-success-50 border-success-200" 
                    : "bg-gray-50 border-gray-200"
                )}
              >
                <button
                  onClick={() => handleTaskToggle(task.id, !task.completed)}
                  className={cn(
                    "flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors",
                    task.completed
                      ? "bg-success-500 border-success-500 text-white"
                      : "border-gray-300 hover:border-primary-400"
                  )}
                  disabled={toggleTaskMutation.isLoading}
                >
                  {task.completed && <CheckCircle className="h-3 w-3" />}
                </button>
                
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "text-sm font-medium",
                      task.completed ? "text-success-800" : "text-gray-900"
                    )}>
                      {task.label}
                    </span>
                    {task.required && (
                      <span className="text-xs bg-red-100 text-red-800 px-2 py-1 rounded-full">
                        Required
                      </span>
                    )}
                  </div>
                  {task.completed_at && (
                    <p className="text-xs text-gray-500 mt-1">
                      Completed: {format(new Date(task.completed_at), 'MMM dd, yyyy HH:mm')}
                    </p>
                  )}
                </div>
                
                <div className="text-sm text-gray-500">
                  #{task.sort_order}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PackageDetail;
