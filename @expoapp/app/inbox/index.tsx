import ResourcePage from '../../components/ResourcePage';

/** Lists messages received by the selected site. */
export default function InboxPage() {
  return <ResourcePage config={{ title: 'Inbox', endpoint: '/inbox', mode: 'list', detailRoute: '/inbox/[id]', collectionKeys: ['data', 'messages', 'inbox'] }} />;
}
