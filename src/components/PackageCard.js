import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Calendar, User, Building } from 'lucide-react';
import { format } from 'date-fns';
import StatusBadge from './StatusBadge';
import { cn } from '../utils/cn';

const PackageCard = ({ package: pkg, className }) => {
  const completedTasks = pkg.tasks?.filter(task => task.completed).length || 0;
  const totalTasks = pkg.tasks?.length || 0;
  const progressPercentage = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  return (
    <div className={cn(
      "card hover:shadow-md transition-shadow duration-200 cursor-pointer",
      className
    )}>
      <Link to={`/packages/${pkg.id}`} className="block">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <StatusBadge status={pkg.status} showIcon />
              <span className="text-sm text-gray-500">
                #{pkg.id}
              </span>
            </div>
            
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {pkg.permit_type} Permit
            </h3>
            
            <div className="space-y-2 text-sm text-gray-600">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-gray-400" />
                <span>{pkg.county_code}</span>
                {pkg.site_address && (
                  <>
                    <span className="text-gray-300">•</span>
                    <span className="truncate">{pkg.site_address}</span>
                  </>
                )}
              </div>
              
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-gray-400" />
                <span className="truncate">{pkg.customer_name}</span>
              </div>
              
              <div className="flex items-center gap-2">
                <Building className="h-4 w-4 text-gray-400" />
                <span className="truncate">{pkg.contractor_company}</span>
              </div>
              
              {pkg.due_date && (
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-gray-400" />
                  <span>Due: {format(new Date(pkg.due_date), 'MMM dd, yyyy')}</span>
                </div>
              )}
            </div>
          </div>
          
          {pkg.accela_record_id && (
            <div className="text-right">
              <span className="text-xs text-gray-500">Accela ID</span>
              <div className="text-sm font-mono text-gray-700">
                {pkg.accela_record_id}
              </div>
            </div>
          )}
        </div>
        
        {/* Progress bar */}
        {totalTasks > 0 && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-sm mb-1">
              <span className="text-gray-600">Checklist Progress</span>
              <span className="text-gray-900 font-medium">
                {completedTasks}/{totalTasks}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className={cn(
                  "h-2 rounded-full transition-all duration-300",
                  progressPercentage === 100 ? "bg-success-500" : "bg-primary-500"
                )}
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
          </div>
        )}
        
        {/* Assigned to */}
        {pkg.assigned_to && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <span>Assigned to:</span>
              <span className="font-medium text-gray-900">{pkg.assigned_to}</span>
            </div>
          </div>
        )}
      </Link>
    </div>
  );
};

export default PackageCard;
