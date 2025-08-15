import axios from 'axios';
import { toast } from 'react-hot-toast';

// Create axios instance with default configuration
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:8080',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for API key if needed
api.interceptors.request.use(
  (config) => {
    const apiKey = process.env.REACT_APP_API_KEY;
    if (apiKey) {
      config.headers['X-API-Key'] = apiKey;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.detail || error.message || 'An error occurred';
    
    // Don't show toast for 401 errors (handled by components)
    if (error.response?.status !== 401) {
      toast.error(message);
    }
    
    return Promise.reject(error);
  }
);

// API endpoints
export const endpoints = {
  // Health check
  health: () => api.get('/health'),
  
  // Counties
  getCounties: () => api.get('/counties'),
  
  // Templates
  getTemplates: (params) => api.get('/admin/templates', { params }),
  createTemplate: (data) => api.post('/admin/templates', data),
  cloneTemplate: (data) => api.post('/admin/templates/clone', data),
  
  // Packages
  getPackages: (params) => api.get('/packages', { params }),
  getPackage: (id) => api.get(`/packages/${id}`),
  createPackage: (data) => api.post('/packages', data),
  updatePackageStatus: (id, status) => api.patch(`/packages/${id}/status`, { new_status: status }),
  toggleTask: (packageId, taskId) => api.post(`/packages/${packageId}/tasks/${taskId}/toggle`),
  
  // Reports
  getReadyForBilling: (county) => api.get('/ready-for-billing.csv', { 
    params: { county },
    responseType: 'text'
  }),
};

// Export the configured axios instance
export { api };

// Helper functions for common operations
export const apiHelpers = {
  // Download CSV data
  downloadCSV: async (endpoint, filename) => {
    try {
      const response = await endpoint;
      const blob = new Blob([response.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading CSV:', error);
      toast.error('Failed to download report');
    }
  },
  
  // Format error messages
  formatError: (error) => {
    if (error.response?.data?.detail) {
      return error.response.data.detail;
    }
    if (error.response?.status === 404) {
      return 'Resource not found';
    }
    if (error.response?.status === 422) {
      return 'Invalid data provided';
    }
    if (error.response?.status === 409) {
      return 'Operation conflicts with current state';
    }
    return error.message || 'An unexpected error occurred';
  },
};
