import ResourcePage from '../../../../components/ResourcePage';

/** Edits an existing review through the project review API. */
export default function EditReviewPage() {
  return <ResourcePage config={{ title: 'Review', endpoint: '/reviews', mode: 'form', fields: [
    { name: 'reviewer', label: 'Reviewer name' }, { name: 'rating', label: 'Rating' }, { name: 'content', label: 'Review', multiline: true },
  ] }} />;
}
