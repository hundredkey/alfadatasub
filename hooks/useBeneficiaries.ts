import { useState, useEffect } from 'react';
import apiClient from '../api/client';

export type Beneficiary = {
  id?: string;
  name: string;
  phone: string;
  type: 'airtime' | 'data' | 'topup' | 'cable' | 'electricity' | 'exam' | 'sms' | 'transfer' | 'recharge_pin';
};

export const useBeneficiaries = (type: Beneficiary['type']) => {
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBeneficiaries = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await apiClient.get('/get-beneficiaries');
      // The response structure might be { status, data: [...] } or just an array
      const data = Array.isArray(response.data?.data) ? response.data.data : Array.isArray(response.data) ? response.data : [];

      // Filter by type for the current service screen
      const filtered = data.filter((b: any) =>
        String(b.type || '').toLowerCase() === type.toLowerCase()
      ).map((b: any) => {
        let sub = '';
        const t = String(b.type || '').toLowerCase();
        if (t === 'topup' || t === 'airtime' || t === 'data') sub = b.network || 'Topup';
        else if (t === 'cable') sub = 'Cable TV';
        else if (t === 'electricity') sub = 'Electricity';
        else if (t === 'transfer') sub = 'Bank Transfer';
        else sub = t.split('_').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

        return {
          id: b.id,
          name: b.name,
          phone: b.phone,
          type: b.type,
          subtitle: sub
        };
      });

      setBeneficiaries(filtered);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch beneficiaries');
    } finally {
      setIsLoading(false);
    }
  };

  const addBeneficiary = async (name: string, phone: string) => {
    try {
      await apiClient.post('/add-beneficiary', { name, phone, type });
      fetchBeneficiaries(); // Refresh list
      return { success: true };
    } catch (err: any) {
      return { success: false, message: err.response?.data?.message || 'Failed to add beneficiary' };
    }
  };

  const deleteBeneficiary = async (phone: string) => {
    try {
      await apiClient.delete(`/delete-beneficiary/${phone}`);
      setBeneficiaries(prev => prev.filter(b => b.phone !== phone));
      return { success: true };
    } catch (err: any) {
      return { success: false, message: err.response?.data?.message || 'Failed to delete beneficiary' };
    }
  };

  useEffect(() => {
    fetchBeneficiaries();
  }, [type]);

  return {
    beneficiaries,
    isLoading,
    error,
    fetchBeneficiaries,
    addBeneficiary,
    deleteBeneficiary
  };
};
