import { useRouter } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";

import { hasNoKnownAllergies } from "@saarthi/core/domain/allergies";
import { Button, Card, Empty, Field, Pill, Screen, s } from "../../components/ui";
import { useClinic } from "../../lib/clinic";

const PAGE = 50;

export default function Patients() {
  const router = useRouter();
  const { patients } = useClinic();
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const query = search.trim().toLowerCase();
  const digits = query.replace(/\D/g, "");
  const found = patients.filter(
    (p) => p.fullName.toLowerCase().includes(query) || (digits.length > 2 && p.phoneE164.includes(digits)),
  );
  return (
    <Screen title="Patients" subtitle={`${patients.length} registered`}>
      <Button title="Register patient" onPress={() => router.push("/patient/new")} />
      <Field label="Search by name or phone" value={search} onChangeText={setSearch} autoCorrect={false} />
      {found.length === 0 && <Empty>{patients.length ? "No patient matches." : "No patients yet."}</Empty>}
      {found.slice(0, limit).map((p) => (
        <Card key={p.id} label={p.fullName} onPress={() => router.push({ pathname: "/patient/[id]", params: { id: p.id } })}>
          <Text style={s.strong}>{p.fullName}</Text>
          <Text style={s.small}>{p.phoneE164}{p.age === null ? "" : ` · ${p.age} years`} · {p.sex}</Text>
          {!hasNoKnownAllergies(p.allergies) && <Pill tone="bad">Allergy: {p.allergies}</Pill>}
        </Card>
      ))}
      {found.length > limit && (
        <Button kind="secondary" title={`Show more (${found.length - limit})`} onPress={() => setLimit(limit + PAGE)} />
      )}
    </Screen>
  );
}
