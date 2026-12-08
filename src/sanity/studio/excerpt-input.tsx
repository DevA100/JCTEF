import { Stack, Text } from "@sanity/ui";
import type { StringInputProps } from "sanity";
import { EXCERPT_MAX, EXCERPT_MIN } from "../schema/limits";

/** The normal text box, with a live character count under it. */
export function ExcerptInput(props: StringInputProps) {
  const length = (props.value ?? "").trim().length;
  const inRange = length >= EXCERPT_MIN && length <= EXCERPT_MAX;
  const hint =
    length < EXCERPT_MIN
      ? `${EXCERPT_MIN - length} more to go`
      : length > EXCERPT_MAX
        ? `${length - EXCERPT_MAX} too many`
        : "Good length";
  return (
    <Stack gap={2}>
      {props.renderDefault(props)}
      <Text size={1} muted={inRange} style={inRange ? undefined : { color: "var(--card-badge-caution-fg-color)" }}>
        {length} / {EXCERPT_MAX} characters · {hint}
      </Text>
    </Stack>
  );
}
