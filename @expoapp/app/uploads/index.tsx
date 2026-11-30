import ResourcePage from '../../components/ResourcePage';

/** Lists files uploaded to the selected site. */
export default function UploadsPage() {
  return <ResourcePage config={{ title: 'Uploads', endpoint: '/uploads', mode: 'list', detailRoute: '/uploads/[id]', collectionKeys: ['data', 'uploads', 'files'] }} />;
}
