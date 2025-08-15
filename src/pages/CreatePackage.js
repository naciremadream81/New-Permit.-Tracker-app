import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from 'react-query';
import { toast } from 'react-hot-toast';
import { ArrowLeft, Save, User, Building, MapPin, FileText } from 'lucide-react';
import { endpoints } from '../services/api';
import { cn } from '../utils/cn';

const CreatePackage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: counties = [] } = useQuery(
    'counties',
    endpoints.getCounties,
    { staleTime: 300000 }
  );

  const { data: templates = [] } = useQuery(
    'templates',
    () => endpoints.getTemplates().then(res => res.data),
    { staleTime: 300000 }
  );

  const { register, handleSubmit, watch, formState: { errors }, setValue } = useForm({
    defaultValues: {
      customer: {
        name: '',
        email: '',
        phone: '',
        address1: '',
        city: '',
        state: 'FL',
        zip: ''
      },
      contractor: {
        company_name: '',
        contact_name: '',
        email: '',
        phone: '',
        license_number: ''
      },
      package: {
        accela_record_id: '',
        county_code: '',
        permit_type: '',
        site_address: '',
        parcel_apn: '',
        jurisdiction: '',
        due_date: '',
        assigned_to: ''
      }
    }
  });

  const watchCountyCode = watch('package.county_code');
  const watchPermitType = watch('package.permit_type');

  // Get available permit types for selected county
  const availablePermitTypes = templates
    .filter(t => t.county_code === watchCountyCode || t.county_code === null)
    .map(t => t.permit_type)
    .filter((value, index, self) => self.indexOf(value) === index);

  const createPackageMutation = useMutation(
    (data) => endpoints.createPackage(data),
    {
      onSuccess: (response) => {
        toast.success('Package created successfully!');
        queryClient.invalidateQueries('packages');
        navigate(`/packages/${response.data.id}`);
      },
      onError: (error) => {
        toast.error('Failed to create package. Please try again.');
        console.error('Create package error:', error);
      }
    }
  );

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      await createPackageMutation.mutateAsync(data);
    } finally {
      setIsSubmitting(false);
    }
  };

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
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Create New Package</h1>
          <p className="text-gray-600 mt-1">
            Set up a new permit package with customer and contractor information
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
        {/* Package Information */}
        <div className="card">
          <div className="flex items-center gap-3 mb-6">
            <FileText className="h-6 w-6 text-primary-600" />
            <h2 className="text-xl font-semibold text-gray-900">Package Information</h2>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Accela Record ID
              </label>
              <input
                type="text"
                {...register('package.accela_record_id')}
                placeholder="Optional - Enter Accela record ID"
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                County <span className="text-red-500">*</span>
              </label>
              <select
                {...register('package.county_code', { required: 'County is required' })}
                className={cn("select", errors.package?.county_code && "border-red-300")}
              >
                <option value="">Select a county</option>
                {counties.map(county => (
                  <option key={county.code} value={county.code}>
                    {county.name}
                  </option>
                ))}
              </select>
              {errors.package?.county_code && (
                <p className="text-red-500 text-sm mt-1">{errors.package.county_code.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Permit Type <span className="text-red-500">*</span>
              </label>
              <select
                {...register('package.permit_type', { required: 'Permit type is required' })}
                className={cn("select", errors.package?.permit_type && "border-red-300")}
                disabled={!watchCountyCode}
              >
                <option value="">Select permit type</option>
                {availablePermitTypes.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
              {errors.package?.permit_type && (
                <p className="text-red-500 text-sm mt-1">{errors.package.permit_type.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Site Address
              </label>
              <input
                type="text"
                {...register('package.site_address')}
                placeholder="Enter site address"
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Parcel/APN
              </label>
              <input
                type="text"
                {...register('package.parcel_apn')}
                placeholder="Enter parcel number or APN"
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Jurisdiction
              </label>
              <input
                type="text"
                {...register('package.jurisdiction')}
                placeholder="Enter jurisdiction"
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Due Date
              </label>
              <input
                type="date"
                {...register('package.due_date')}
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Assigned To
              </label>
              <input
                type="text"
                {...register('package.assigned_to')}
                placeholder="Enter assignee name"
                className="input"
              />
            </div>
          </div>
        </div>

        {/* Customer Information */}
        <div className="card">
          <div className="flex items-center gap-3 mb-6">
            <User className="h-6 w-6 text-primary-600" />
            <h2 className="text-xl font-semibold text-gray-900">Customer Information</h2>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('customer.name', { required: 'Customer name is required' })}
                placeholder="Enter customer full name"
                className={cn("input", errors.customer?.name && "border-red-300")}
              />
              {errors.customer?.name && (
                <p className="text-red-500 text-sm mt-1">{errors.customer.name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                type="email"
                {...register('customer.email')}
                placeholder="Enter email address"
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Phone
              </label>
              <input
                type="tel"
                {...register('customer.phone')}
                placeholder="Enter phone number"
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Address Line 1
              </label>
              <input
                type="text"
                {...register('customer.address1')}
                placeholder="Enter street address"
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                City
              </label>
              <input
                type="text"
                {...register('customer.city')}
                placeholder="Enter city"
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                State
              </label>
              <input
                type="text"
                {...register('customer.state')}
                defaultValue="FL"
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ZIP Code
              </label>
              <input
                type="text"
                {...register('customer.zip')}
                placeholder="Enter ZIP code"
                className="input"
              />
            </div>
          </div>
        </div>

        {/* Contractor Information */}
        <div className="card">
          <div className="flex items-center gap-3 mb-6">
            <Building className="h-6 w-6 text-primary-600" />
            <h2 className="text-xl font-semibold text-gray-900">Contractor Information</h2>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Company Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('contractor.company_name', { required: 'Company name is required' })}
                placeholder="Enter company name"
                className={cn("input", errors.contractor?.company_name && "border-red-300")}
              />
              {errors.contractor?.company_name && (
                <p className="text-red-500 text-sm mt-1">{errors.contractor.company_name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Contact Name
              </label>
              <input
                type="text"
                {...register('contractor.contact_name')}
                placeholder="Enter contact person name"
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                type="email"
                {...register('contractor.email')}
                placeholder="Enter email address"
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Phone
              </label>
              <input
                type="tel"
                {...register('contractor.phone')}
                placeholder="Enter phone number"
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                License Number
              </label>
              <input
                type="text"
                {...register('contractor.license_number')}
                placeholder="Enter license number"
                className="input"
              />
            </div>
          </div>
        </div>

        {/* Form Actions */}
        <div className="flex items-center justify-end gap-4 pt-6 border-t border-gray-200">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="btn-secondary"
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting}
          >
            <Save className="h-5 w-5 mr-2" />
            {isSubmitting ? 'Creating...' : 'Create Package'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreatePackage;
