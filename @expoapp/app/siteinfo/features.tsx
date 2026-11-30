import ResourcePage from '../../components/ResourcePage';

/** Provides the selected site's enabled feature settings. */
export default function SiteFeaturesPage() {
  return <ResourcePage config={{ title: 'Site features', endpoint: '/siteinfo/features', mode: 'settings', fields: [
    { name: 'features', label: 'Features configuration (JSON)', multiline: true },
  ] }} />;
}
