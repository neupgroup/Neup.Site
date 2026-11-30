import * as SecureStore from 'expo-secure-store';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { useFocusEffect } from 'expo-router';
import appInfo from '@base/appinfo.json';
import { useCallback, useEffect, useState } from 'react';

const API_PREFIX = '/bridge/api.v1';

type ProjectResponse = { projects?: { id?: string }[]; sites?: { id?: string }[] };

/** Reads an API response and converts server failures into useful screen errors. */
async function parseApiResponse<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const message = typeof payload.error === 'string' ? payload.error : payload.error?.[0]?.message;
    throw new Error(message || `Request failed (${response.status}).`);
  }
  return payload as T;
}

/** Loads the signed-in account's saved site connection and exposes site-scoped API requests. */
export default function useSiteApi() {
  const { token, authenticated, loading: authLoading } = useAuthSession();
  const [baseUrl, setBaseUrl] = useState('');
  const [project, setProject] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    if (authLoading) return () => { mounted = false; };
    if (!authenticated || !token) {
      setLoading(false);
      setError('Sign in to Neup to view this page.');
      return () => { mounted = false; };
    }
    setLoading(true);
    setError('');
    void Promise.all([
      SecureStore.getItemAsync('site-manager.base-url'),
      SecureStore.getItemAsync('site-manager.site'),
    ]).then(async ([savedBaseUrl, savedProject]) => {
      const apiBaseUrl = (savedBaseUrl || appInfo.apiBaseUrl).replace(/\/+$/, '');
      if (savedProject) return { apiBaseUrl, projectId: savedProject };
      const response = await fetch(`${apiBaseUrl}${API_PREFIX}/projects`, { headers: { Accept: 'application/json', 'x-auth': token } });
      const projects = await parseApiResponse<ProjectResponse>(response);
      const projectId = (projects.projects ?? projects.sites ?? []).find((entry) => entry.id)?.id ?? '';
      if (projectId) await SecureStore.setItemAsync('site-manager.site', projectId);
      return { apiBaseUrl, projectId };
    }).then(({ apiBaseUrl, projectId }) => {
      if (!mounted) return;
      setBaseUrl(apiBaseUrl);
      setProject(projectId);
      if (!projectId) setError('No project is available for this account.');
    }).catch((cause) => {
      if (mounted) setError(cause instanceof Error ? cause.message : 'Unable to connect to the site API.');
    }).finally(() => {
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; };
  }, [authLoading, authenticated, token]);

  useFocusEffect(useCallback(() => {
    let mounted = true;
    void SecureStore.getItemAsync('site-manager.site').then((savedProject) => {
      if (mounted && savedProject) setProject(savedProject);
    });
    return () => { mounted = false; };
  }, []));

  /** Sends an authenticated request scoped to the currently selected project. */
  const request = useCallback(async <T,>(path: string, options: { method?: string; body?: unknown } = {}) => {
    if (!baseUrl || !token || !project) throw new Error('A signed-in account and project are required.');
    const response = await fetch(`${baseUrl}${API_PREFIX}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json', token, 'x-project': project,
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
    return parseApiResponse<T>(response);
  }, [baseUrl, project, token]);

  return { authenticated, loading: loading || authLoading, error, project, request };
}
