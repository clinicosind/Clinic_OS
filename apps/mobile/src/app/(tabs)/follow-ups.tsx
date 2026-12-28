import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Text, View } from "react-native";

import { classifyFollowUpBucket, computeSnoozedDueDate, type FollowUpBucket } from "@saarthi/core/domain/followups";
import { buildIstIso, formatIstShortDate } from "@saarthi/core/domain/ist-time";
import { contactPhone } from "@saarthi/core/domain/patients";
import type { FollowUpTask } from "@saarthi/core/types";
import { Button, CallButton, Card, Chips, Empty, Notice, Pill, Screen, s } from "../../components/ui";
import { useClinic } from "../../lib/clinic";

const FILTERS: { value: FollowUpBucket; label: string }[] = [
  { value: "overdue", label: "Overdue" },
  { value: "due_today", label: "Due today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "contacted", label: "Contacted" },
  { value: "completed", label: "Done" },
];

export default function FollowUps() {
  const router = useRouter();
  const { followUps } = useClinic();
  const [filter, setFilter] = useState<FollowUpBucket>("due_today");
  const count = (bucket: FollowUpBucket) => followUps.filter((t) => classifyFollowUpBucket(t) === bucket).length;
  const shown = followUps.filter((t) => classifyFollowUpBucket(t) === filter);
  return (
    <Screen title="Follow-ups" subtitle={`${count("overdue")} overdue · ${count("due_today")} due today`}>
      <Button title="New follow-up" onPress={() => router.push("/follow-up/new")} />
      <Notice tone="plain">The app does not send WhatsApp or SMS yet. Contact the patient yourself, then mark it here.</Notice>
      <Chips options={FILTERS.map((f) => ({ ...f, label: `${f.label} ${count(f.value)}` }))} value={filter} onChange={setFilter} />
      {shown.length === 0 && <Empty>Nothing in this list.</Empty>}
      {shown.map((t) => <Task key={t.id} task={t} />)}
    </Screen>
  );
}

function Task({ task }: { task: FollowUpTask }) {
  const { actor, patients, run } = useClinic();
  const [busy, setBusy] = useState(false);
  const bucket = classifyFollowUpBucket(task);
  const open = bucket !== "completed" && bucket !== "closed";

  async function act(action: Parameters<typeof run>[0]) {
    setBusy(true);
    const result = await run(action);
    setBusy(false);
    if (!result.ok) Alert.alert("Not saved", result.error);
  }
  return (
    <Card>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={[s.strong, { flex: 1 }]}>{task.patientName}</Text>
        {task.priority === "PRIORITY" && <Pill tone="bad">Priority</Pill>}
      </View>
      <Text style={s.body}>{task.reason}</Text>
      <Text style={s.small}>Due {formatIstShortDate(task.dueAt)} · {task.doctorName}</Text>
      {task.outreachNote ? <Text style={s.small}>{task.outreachNote}</Text> : null}
      {open && (
        <View style={s.wrap}>
          <CallButton phone={contactPhone(task, patients)} />
          {task.state !== "CONTACTED" && (
            <Button kind="secondary" title="Mark contacted" busy={busy}
              onPress={() => void act((repo, who) => repo.updateFollowUpStatus(task.id, "CONTACTED", who,
                `Marked as contacted by ${actor.name}. The app did not send a message.`))} />
          )}
          <Button kind="secondary" title="Done" disabled={busy}
            onPress={() => void act((repo, who) => repo.updateFollowUpStatus(task.id, "COMPLETED", who, `Marked completed by ${actor.name}.`))} />
          <Button kind="secondary" title="+3 days" disabled={busy}
            onPress={() => void act((repo, who) => repo.snoozeFollowUp(task.id, buildIstIso(computeSnoozedDueDate(task.dueAt, 3), "10:00"), who))} />
        </View>
      )}
    </Card>
  );
}
