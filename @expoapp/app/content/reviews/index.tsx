import ResourcePage from '../../../components/ResourcePage';

/** Lists reviews associated with the active project. */
export default function ReviewsPage() {
  return <ResourcePage config={{ title: 'Reviews', endpoint: '/reviews', mode: 'list', createRoute: '/content/reviews/new', createLabel: 'Add customer review', detailRoute: '/content/reviews/[id]' }} />;
}
