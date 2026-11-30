import ResourcePage from '../../components/ResourcePage';

/** Shows details for a site upload. */
export default function UploadDetailPage() {
  return <ResourcePage config={{ title: 'Upload', endpoint: '/uploads', mode: 'detail' }} />;
}
