import { useState, type FormEvent } from 'react';
import { TopAppBar } from '../components/shell';
import { IconButton } from '../components/ui';
import { Dialog, snackbar } from '../components/overlays';
import { StudentFields, ADD_SECTIONS, emptyValues, toPayload, validate, type Values } from '../components/StudentFields';
import { createStudent, type CreatedStudent, type NewStudentInput } from '../lib/staffStudents';
import { X } from '../ds/icons';
import '../styles/staff-students.css';
import { IosBtn } from '../components/ui';

/**
 * «افزودن دانش‌آموز»: for the admin and the deputies. The account is created by the create-student function
 * (username = national code, temporary password shown once). Nothing is shown to the student here.
 */
export default function StaffAddStudent({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [values, setValues] = useState<Values>(() => emptyValues(ADD_SECTIONS));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedStudent | null>(null);

  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = validate(values, ADD_SECTIONS);
    if (problem) return setError(problem);
    setError(null);
    setBusy(true);
    const payload = toPayload(values) as unknown as NewStudentInput;
    const res = await createStudent(payload);
    setBusy(false);
    if (!res.ok) return setError(res.message);
    setCreated(res.student);
  };

  return (
    <div className="screen staff-add">
      <TopAppBar
        title="افزودن دانش‌آموز"
        subtitle="ثبت حساب و مشخصات"
        leading={<IconButton icon={X} label="بستن" onClick={onClose} />}
        actions={
          <IosBtn type="submit" form="staff-add-form" className="btn btn-filled staff-save" disabled={busy}>
            {busy ? 'در حال ثبت…' : 'ثبت'}
          </IosBtn>
        }
      />
      <form id="staff-add-form" className="content narrow admin-page float-space staff-form" onSubmit={submit} noValidate>
        <p className="muted staff-hint">فیلدهای ستاره‌دار الزامی‌اند. نام کاربری ورود دانش‌آموز همان کد ملی است.</p>
        <StudentFields sections={ADD_SECTIONS} values={values} onChange={set} disabled={busy} />
        {error && <p role="alert" className="staff-error">{error}</p>}
      </form>

      <CreatedDialog
        student={created}
        onDone={() => {
          setCreated(null);
          onCreated();
        }}
      />
    </div>
  );
}

function CreatedDialog({ student, onDone }: { student: CreatedStudent | null; onDone: () => void }) {
  const copy = async () => {
    if (!student) return;
    try {
      await navigator.clipboard.writeText(`نام کاربری: ${student.username}\nرمز اولیه: ${student.temporaryPassword}`);
      snackbar.show('در کلیپ‌بورد کپی شد.');
    } catch {
      snackbar.show('کپی انجام نشد. متن را دستی یادداشت کنید.');
    }
  };
  return (
    <Dialog
      open={student !== null}
      onClose={onDone}
      title="دانش‌آموز ثبت شد"
      actions={
        <>
          <IosBtn type="button" className="btn btn-text" onClick={copy}>کپی</IosBtn>
          <IosBtn type="button" className="btn btn-filled" onClick={onDone}>متوجه شدم</IosBtn>
        </>
      }
    >
      {student && (
        <div className="staff-created">
          <p className="t-body-m">این اطلاعات را همین الان به دانش‌آموز یا خانواده بدهید. رمز فقط همین یک بار نمایش داده می‌شود.</p>
          <p className="t-body-m">نام کاربری: <strong dir="ltr">{student.username}</strong></p>
          <p className="t-body-m">رمز اولیه: <strong dir="ltr" className="staff-code">{student.temporaryPassword}</strong></p>
          <p className="muted t-body-s">بعد از اولین ورود، برنامه از دانش‌آموز می‌خواهد رمزش را تغییر دهد (اختیاری).</p>
        </div>
      )}
    </Dialog>
  );
}
