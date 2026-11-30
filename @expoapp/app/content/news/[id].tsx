import ResourcePage from '../../../components/ResourcePage';

/** Shows one news article by its slug--id reference. */
export default function NewsDetailPage() {
  return <ResourcePage config={{ title: 'News article', endpoint: '/articles', mode: 'detail', editRoute: '/content/news/[id]/edit' }} />;
}
