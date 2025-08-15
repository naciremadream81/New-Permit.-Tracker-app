import React from 'react';
import { cn } from '../utils/cn';

const statusConfig = {
  'Draft': {
    label: 'Draft',
    className: 'badge-draft',
    color: 'gray'
  },
  'In Review': {
    label: 'In Review',
    className: 'badge-review',
    color: 'blue'
  },
  'Corrections Needed': {
    label: 'Corrections',
    className: 'badge-corrections',
    color: 'warning'
  },
  'Approved for Delivery': {
    label: 'Approved',
    className: 'badge-approved',
    color: 'success'
  },
  'Delivered to Billing': {
    label: 'Delivered',
    className: 'badge-delivered',
    color: 'purple'
  },
  'On Hold': {
    label: 'On Hold',
    className: 'badge-hold',
    color: 'danger'
  }
};

const StatusBadge = ({ status, size = 'default', showIcon = false }) => {
  const config = statusConfig[status] || statusConfig['Draft'];
  
  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    default: 'px-2.5 py-0.5 text-xs',
    lg: 'px-3 py-1 text-sm'
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full font-medium',
        config.className,
        sizeClasses[size]
      )}
    >
      {showIcon && (
        <span className={cn(
          'mr-1.5 h-2 w-2 rounded-full',
          `bg-${config.color}-400`
        )} />
      )}
      {config.label}
    </span>
  );
};

export default StatusBadge;
