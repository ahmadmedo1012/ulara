import { useState } from 'react';
import { toast } from '../lib/toast';
import { emptyRunDraft, runPayload, type RunDraft } from '../lib/offering-run';
import { useCreateOffering, type AdminCourse, type OfferingFormInput } from './useResources';

/** An offering is always submitted for the course picked in the current page. */
export function useOfferingDraft() {
  const [offeringCourse, setOfferingCourse] = useState<AdminCourse | null>(null);
  const [offeringForm, setOfferingForm] = useState<OfferingFormInput>({
    courseId: '', teacherId: '', term: '', room: '', capacity: 40,
  });
  const [run, setRun] = useState<RunDraft>(emptyRunDraft);
  const createOffering = useCreateOffering();
  const closeOfferingForm = () => setOfferingCourse(null);
  const openOfferingForm = (course: AdminCourse) => {
    // The backend offering-create schema defaults to 40 seats.
    setOfferingForm({ courseId: course.id, teacherId: '', term: '', room: '', capacity: 40 });
    setRun(emptyRunDraft);
    setOfferingCourse(course);
  };
  const submitOffering = (provider?: unknown) => {
    if (!offeringCourse) return;
    const room = offeringForm.room?.trim() ?? '';
    const term = offeringForm.term.trim();
    createOffering.mutate(
      {
        courseId: offeringCourse.id,
        teacherId: offeringForm.teacherId,
        term,
        ...(room ? { room } : {}),
        capacity: offeringForm.capacity,
        ...runPayload(run),
      },
      {
        onSuccess: () => {
          if (provider === true) toast.success(`فُتحت دفعة «${term}» لمقرّر «${offeringCourse.name}».`, { title: 'تمّ فتح الدفعة' });
          else toast.success(`فُتحت شعبة «${offeringCourse.name}» للفصل «${term}».`, { title: 'تمّ فتح الشعبة' });
          closeOfferingForm();
        },
      },
    );
  };
  return { offeringCourse, offeringForm, setOfferingForm, createOffering, closeOfferingForm, openOfferingForm, submitOffering, run, setRun };
}
