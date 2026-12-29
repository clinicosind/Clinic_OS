import { useLocalSearchParams, useRouter } from "expo-router";
import { Text, View } from "react-native";

import { formatIstShortDate, formatRelativeDayLabel } from "@saarthi/core/domain/ist-time";
import { canDraftClinicalNote } from "@saarthi/core/domain/permissions";
import { AllergyBanner, BookingState } from "../../components/clinic-parts";
import { ConsentNotice } from "../../components/ConsentFields";
import { Button, CallButton, Card, Empty, Pill, Screen, s } from "../../components/ui";
import { useClinic } from "../../lib/clinic";

export default function PatientPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { actor, patients, bookings, notes } = useClinic();
  const patient = patients.find((p) => p.id === id);
  if (!patient) return <Screen title="Patient" back><Empty>This patient was not found.</Empty></Screen>;

  const canWrite = canDraftClinicalNote(actor.role);
  const visits = bookings.filter((b) => b.patientId === id).reverse();
  const history = notes.filter((n) => n.patientId === id);
  const openNote = (noteId?: string) =>
    router.push({ pathname: "/note/[patientId]", params: { patientId: id, ...(noteId ? { noteId } : {}) } });

  return (
    <Screen title={patient.fullName} back>
      <AllergyBanner allergies={patient.allergies} />
      <ConsentNotice patient={patient} />
      <Card>
        <Text style={s.body}>{patient.phoneE164}</Text>
        <Text style={s.small}>
          {patient.age === null ? "Age not recorded" : `${patient.age} years`} · {patient.sex} · Speaks {patient.preferredLanguage}
        </Text>
        <Text style={s.small}>
          Last visit: {patient.lastVisitAt ? formatIstShortDate(patient.lastVisitAt) : "none yet"}
        </Text>
        <View style={s.wrap}>
          <CallButton phone={patient.phoneE164} />
          <Button kind="secondary" title="Agreement" onPress={() => router.push({ pathname: "/patient/consent/[id]", params: { id } })} />
          <Button kind="secondary" title="Book" onPress={() => router.push({ pathname: "/booking/new", params: { patientId: id } })} />
          <Button kind="secondary" title="Follow-up" onPress={() => router.push({ pathname: "/follow-up/new", params: { patientId: id } })} />
          <Button kind="secondary" title="Edit details" onPress={() => router.push({ pathname: "/patient/edit/[id]", params: { id } })} />
          {canWrite && <Button title="Write note" onPress={() => openNote()} />}
        </View>
      </Card>

      <Text style={s.title}>Consultation notes</Text>
      {history.length === 0 && <Empty>No notes yet.</Empty>}
      {history.map((n) => (
        <Card key={n.id}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Text style={[s.strong, { flex: 1 }]}>{n.workingDiagnosis || "Untitled draft"}</Text>
            {n.noteState === "DRAFT" ? <Pill tone="warn">Draft</Pill> : <Pill tone="good">Signed and locked</Pill>}
          </View>
          <Text style={s.body}>{n.chiefComplaint}</Text>
          {n.prescription.map((rx) => (
            <Text key={rx.id} style={s.body}>• {[rx.medicine, rx.instruction, rx.duration].filter(Boolean).join(", ")}</Text>
          ))}
          <Text style={s.small}>
            {n.authorName} · {formatIstShortDate(n.approvedAt ?? n.updatedAt)}
            {n.contentHash ? ` · fingerprint ${n.contentHash.slice(0, 10)}` : ""}
          </Text>
          {n.noteState === "DRAFT" && canWrite && (
            <Button kind="secondary" title="Continue draft" onPress={() => openNote(n.id)} />
          )}
        </Card>
      ))}

      <Text style={s.title}>Appointments</Text>
      {visits.length === 0 && <Empty>No appointments yet.</Empty>}
      {visits.map((b) => (
        <Card key={b.id}>
          <Text style={s.strong}>{formatRelativeDayLabel(b.startsAt)}</Text>
          <Text style={s.small}>{b.doctorName} · {b.intent}</Text>
          <BookingState state={b.state} />
        </Card>
      ))}
    </Screen>
  );
}
