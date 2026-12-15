// src/api/legalHoldApi.js
import apiClient from './apiClient';

// Legal Hold place karne ke liye
export const placeLegalHold = async (headerId, caseReference, reason) => {
  const response = await apiClient.post(`/api/legal-holds/place/${headerId}`, {
    caseReference,
    reason,
  });
  return response.data;
};

// Legal Hold release karne ke liye
export const releaseLegalHold = async (holdId) => {
  const response = await apiClient.post(`/api/legal-holds/release/${holdId}`);
  return response.data;
};

// Agar aapko alag se status check karna ho (optional)
export const getLegalHoldStatus = async (headerId) => {
  const response = await apiClient.get(`/api/legal-holds/status/${headerId}`);
  return response.data;
};