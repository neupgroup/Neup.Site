import ResourcePage from '../../components/ResourcePage';

/** Provides the selected site's visual design settings. */
export default function SiteDesignPage() {
  return <ResourcePage config={{ title: 'Site design', endpoint: '/siteinfo/design', mode: 'settings', fields: [
    { name: 'design', label: 'Design configuration (JSON)', multiline: true },
  ] }} />;
}
