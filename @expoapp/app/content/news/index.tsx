import ResourcePage from '../../../components/ResourcePage';

/** Lists news entries from the active project. */
export default function NewsPage() {
  return <ResourcePage config={{ title: 'News', endpoint: '/articles', mode: 'list', createRoute: '/content/news/new', createLabel: 'Create news article', detailRoute: '/content/news/[id]', collectionKeys: ['data', 'articles'] }} />;
}
