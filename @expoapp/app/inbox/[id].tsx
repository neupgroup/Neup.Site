import ResourcePage from '../../components/ResourcePage';

/** Displays one message from the site's inbox. */
export default function InboxDetailPage() {
  return <ResourcePage config={{ title: 'Inbox message', endpoint: '/inbox', mode: 'detail' }} />;
}
