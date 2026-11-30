import ResourcePage from '../../components/ResourcePage';

/** Edits the identity fields of the selected site. */
export default function SiteIdentityPage() {
  return <ResourcePage config={{ title: 'Site identity', endpoint: '/siteinfo/identity', mode: 'settings', fields: [
    { name: 'name', label: 'Site name' }, { name: 'description', label: 'Description', multiline: true }, { name: 'logoUrl', label: 'Logo URL' },
  ] }} />;
}
