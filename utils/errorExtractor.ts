export const extractErrorMessage = (err: any, fallback: string = 'An unexpected error occurred') => {
  const serverData = err.response?.data;
  
  if (serverData) {
    if (typeof serverData === 'string') return serverData;
    if (serverData.message) return serverData.message;
    if (serverData.error) return serverData.error;
    if (serverData.errors) {
      const firstErr: any = Object.values(serverData.errors)[0];
      return Array.isArray(firstErr) ? firstErr[0] : String(firstErr);
    }
  }
  
  if (err.message) return err.message;
  
  return fallback;
};
