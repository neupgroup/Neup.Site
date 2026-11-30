import ResourcePage from '../../../components/ResourcePage';

/** Displays a review selected by its route identifier. */
export default function ReviewDetailPage() {
  return <ResourcePage config={{ title: 'Review', endpoint: '/reviews', mode: 'detail', editRoute: '/content/reviews/[id]/edit' }} />;
}
