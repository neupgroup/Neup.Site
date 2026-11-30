import ResourcePage from '../../../components/ResourcePage';

/** Provides a review creation form backed by the site API. */
export default function NewReviewPage() {
  return <ResourcePage config={{ title: 'Review', endpoint: '/reviews', mode: 'form', fields: [
    { name: 'reviewer', label: 'Reviewer name' }, { name: 'rating', label: 'Rating' }, { name: 'content', label: 'Review', multiline: true },
  ] }} />;
}
