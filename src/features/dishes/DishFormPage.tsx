import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';

import { PageHeader } from '../../app/PageHeader';
import { LoadError } from '../../app/ui/LoadError';
import { PageSkeleton } from '../../app/ui/Skeleton';
import { useToast } from '../../app/toast/toastContext';
import { collectCategories } from '../../lib/dishFilters';
import { useUid } from '../auth/AuthContext';
import { useIngredients } from '../ingredients/useIngredients';
import { DishEditor } from './DishEditor';
import { addDish, updateDish } from './dishesApi';
import { DEFAULT_CATEGORIES, dishToForm, emptyDishForm, type DishFormData } from './dishForm';
import { useDishes } from './useDishes';

/** /dishes/new and /dishes/:id/edit */
export function DishFormPage() {
  const { id } = useParams();
  const isEdit = id !== undefined;
  const uid = useUid();
  const navigate = useNavigate();
  const toast = useToast();
  const dishes = useDishes();
  const ingredients = useIngredients();

  const dish = isEdit ? dishes.data.find((d) => d.id === id) : undefined;
  const categorySuggestions = useMemo(
    () => collectCategories(dishes.data, DEFAULT_CATEGORIES),
    [dishes.data],
  );
  const back = isEdit ? `/dishes/${id}` : '/dishes';
  const title = isEdit ? 'Edit dish' : 'New dish';

  if (dishes.loading || ingredients.loading)
    return (
      <>
        <PageHeader title={title} back={back} />
        <PageSkeleton label="Loading…" />
      </>
    );
  const loadError = dishes.error ?? ingredients.error;
  if (loadError)
    return (
      <>
        <PageHeader title={title} back={back} />
        <div className="p-4 md:p-8">
          <LoadError what="your dishes" error={loadError} />
        </div>
      </>
    );
  if (isEdit && !dish) {
    return (
      <>
        <PageHeader title="Dish not found" back="/dishes" />
        <p className="px-4 py-8 text-stone-600 md:px-8">This dish does not exist or was deleted.</p>
      </>
    );
  }

  function handleSubmit(data: DishFormData) {
    if (!uid) throw new Error('Not signed in');
    // Writes land in the local cache immediately; the server confirms later
    // (or when back online), so navigate without waiting.
    const logFailure = toast.failed(`Could not save “${data.title}”`);
    toast.success(dish ? 'Changes saved.' : 'Dish saved.');
    if (dish) {
      updateDish(uid, dish.id, data).catch(logFailure);
      navigate(`/dishes/${dish.id}`, { replace: true });
    } else {
      const created = addDish(uid, data);
      created.done.catch(logFailure);
      navigate(`/dishes/${created.id}`, { replace: true });
    }
  }

  return (
    <>
      <PageHeader title={title} back={back} />
      <DishEditor
        key={dish?.id ?? 'new'}
        initialValues={dish ? dishToForm(dish) : emptyDishForm()}
        ingredients={ingredients.data}
        categorySuggestions={categorySuggestions}
        submitLabel={isEdit ? 'Save changes' : 'Save dish'}
        onSubmit={handleSubmit}
        onCancel={() => navigate(back)}
      />
    </>
  );
}
