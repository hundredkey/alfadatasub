import { useEffect, useState } from 'react';
import apiClient from '../api/client';
import { useAuthStore } from '../store/useAuthStore';

export interface CallSubPlan {
  id: number | string;
  name: string;
  network: string;
  type?: string | null;
  network_id?: number | string;
  plan_id?: string | number;
  days?: string | number | null;
  price: string | number;
  status?: string | number;
}

/**
 * Returns the normalized plan type (defaults to "Standard").
 */
export function getCallSubPlanType(plan: CallSubPlan): string {
  return (plan.type || 'Standard').trim() || 'Standard';
}

/**
 * Extracts unique normalized plan types from a list of Call Subscription plans.
 */
export function extractCallSubTypes(plans: CallSubPlan[]): string[] {
  return Array.from(new Set(plans.map((p) => getCallSubPlanType(p))));
}

let cachedAllPlans: CallSubPlan[] | null = null;
let cachedToken: string | null = null;
let inFlightAllPlans: Promise<CallSubPlan[]> | null = null;

function extractPlansArray(payload: any): CallSubPlan[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.plans)) return payload.plans;
  if (Array.isArray(payload?.call_sub_plans)) return payload.call_sub_plans;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.data?.plans)) return payload.data.plans;
  return [];
}

/**
 * Fetches active Call Subscription plans for the current session (cached per session/token).
 */
export async function fetchAllCallSubPlans(forceRefresh = false): Promise<CallSubPlan[]> {
  const currentToken = useAuthStore.getState().token;

  if (cachedToken !== currentToken) {
    cachedAllPlans = null;
    inFlightAllPlans = null;
    cachedToken = currentToken;
  }

  if (!forceRefresh && cachedAllPlans !== null) {
    return cachedAllPlans;
  }

  if (!forceRefresh && inFlightAllPlans) {
    return inFlightAllPlans;
  }

  inFlightAllPlans = apiClient
    .get('/get-call-sub-plans')
    .then((res) => {
      const plans = extractPlansArray(res.data);
      cachedAllPlans = plans;
      cachedToken = currentToken;
      return plans;
    })
    .catch((err) => {
      console.log('Error fetching call sub availability', err);
      return [];
    })
    .finally(() => {
      inFlightAllPlans = null;
    });

  return inFlightAllPlans;
}

/**
 * Fetches Call Subscription plans for a specific network (optionally filtered by type).
 */
export async function fetchCallSubPlansByNetwork(
  network: string,
  type?: string
): Promise<CallSubPlan[]> {
  if (!network) return [];
  const params: Record<string, string> = { network };
  if (type) params.type = type;
  const res = await apiClient.get('/get-call-sub-plans', {
    params,
  });
  return extractPlansArray(res.data);
}

/**
 * Clears the in-memory Call Subscription session cache.
 */
export function clearCallSubCache(): void {
  cachedAllPlans = null;
  cachedToken = null;
  inFlightAllPlans = null;
}

/**
 * Formats validity days for display, returning null if empty.
 */
export function formatCallSubValidity(days?: string | number | null): string | null {
  if (days === undefined || days === null) return null;
  const trimmed = String(days).trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const count = Number(trimmed);
    return `${trimmed} ${count === 1 ? 'Day' : 'Days'}`;
  }
  return trimmed;
}

/**
 * Hook returning session-cached Call Subscription availability.
 */
export function useCallSubAvailability() {
  const token = useAuthStore((s) => s.token);
  const hasValidCache = cachedAllPlans !== null && cachedToken === token;
  const [hasCallSubPlans, setHasCallSubPlans] = useState<boolean>(
    hasValidCache && cachedAllPlans ? cachedAllPlans.length > 0 : false
  );
  const [isChecking, setIsChecking] = useState<boolean>(!hasValidCache);

  useEffect(() => {
    let isMounted = true;
    setIsChecking(true);

    fetchAllCallSubPlans()
      .then((plans) => {
        if (isMounted) {
          setHasCallSubPlans(plans.length > 0);
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsChecking(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [token]);

  return { hasCallSubPlans, isChecking };
}
