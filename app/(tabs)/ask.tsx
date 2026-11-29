import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, ScrollViewInstance, StyleSheet, TextInput, TextInputInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedPressable, Appear, Dots, Pop, usePressScale, useReduceMotion } from '@/components/motion';
import { StartlineIcon, StartlineIconName } from '@/components/StartlineIcon';
import { DemoNotice, PillButton, Txt } from '@/components/ui';
import { appliesHere, SOURCES } from '@/content/sources';
import { PRIORITY_OPTIONS, STEPS } from '@/content/steps';
import { ask, AnswerResult, Citation } from '@/logic/answer';
import { placeLabel } from '@/logic/plan';
import { useApp } from '@/state/AppState';
import { color, font, palette, radius, shadow, space } from '@/theme/tokens';

// v3.1 "14 Ask Startline", "22 Ask / Thinking" and "15 AI answer with sources".

interface Turn {
  id: number;
  question: string;
  result: AnswerResult;
  time: string;
  // Answers that come from the source register first show the sources being
  // checked. Urgent and personal questions skip this: they must never wait.
  checking: boolean;
}

// How long each source row takes to resolve while checking.
const ROW_MS = 450;
const START_MS = 500;

const SUGGESTED = ['How do I get a health card?', 'Where can I find a shelter tonight?', 'How do I apply for a SIN?', 'Where are free English classes?'];

const STATUS_LABEL: Record<string, string> = {
  claimant: 'Refugee claimant',
  protected: 'Protected person',
  resettled: 'Resettled refugee',
  other: 'Another status',
};

const clock = () => {
  const d = new Date();
  return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const domain = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0];

export default function Ask() {
  const { profile } = useApp();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const [text, setText] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const scroll = useRef<ScrollViewInstance>(null);
  const input = useRef<TextInputInstance>(null);
  const answering = turns.some((t) => t.checking);

  const send = (q: string) => {
    const question = q.trim();
    if (!question || answering) return;
    const here = SOURCES.filter((s) => appliesHere(s, profile.province, profile.city));
    const result = ask(question, here);
    const id = Date.now();
    const checking = !reduce && (result.kind === 'answer' || result.kind === 'unsupported');
    setTurns((t) => [...t, { id, question, result, time: clock(), checking }]);
    if (checking) {
      const rows = result.kind === 'answer' ? result.citations.length : 1;
      setTimeout(() => setTurns((t) => t.map((x) => (x.id === id ? { ...x, checking: false } : x))), START_MS + rows * ROW_MS + 450);
    }
    setText('');
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  };

  const context = [
    { icon: 'Pin' as StartlineIconName, label: placeLabel(profile) },
    ...(profile.status && STATUS_LABEL[profile.status] ? [{ label: STATUS_LABEL[profile.status] }] : []),
    ...(profile.priorities[0] ? [{ label: PRIORITY_OPTIONS.find((p) => p.id === profile.priorities[0])?.label ?? '' }] : []),
  ].filter((c) => c.label);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.surfaceWarm }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {turns.length ? (
        // Conversation: the compact bar from "15" and "22"
        <View style={[styles.bar, { paddingTop: insets.top + space[2] }]}>
          <RoundButton icon="Arrow left" label="Back to Ask" onPress={() => setTurns([])} />
          <View style={{ alignItems: 'center' }}>
            <Txt variant="cardTitle" accessibilityRole="header">
              Ask Startline
            </Txt>
            <Txt variant="caption" style={{ color: color.textSecondary }}>
              {answering ? 'Finding sources' : 'Answers with sources'}
            </Txt>
          </View>
          <RoundButton icon="More" label="Start a new question" onPress={() => setTurns([])} />
        </View>
      ) : null}
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: turns.length ? space[2] : insets.top + space[3], paddingHorizontal: space[6], paddingBottom: 220, gap: turns.length ? space[4] : space[5] }}
      >
        {turns.length === 0 ? (
          <>
            <View style={styles.header}>
              <View style={styles.tile44}>
                <StartlineIcon name="Sparkle" size={22} color={palette.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt style={styles.h24} accessibilityRole="header">
                  Ask Startline
                </Txt>
                <Txt variant="caption" style={{ color: color.textSecondary }}>
                  AI navigation assistant
                </Txt>
              </View>
              <RoundButton icon="More" label="More from Startline" onPress={() => router.push('/help')} />
            </View>
            <LinearGradient colors={[palette.teal800, palette.deep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.intro}>
              <Txt style={[styles.h24, { color: palette.white }]}>What can I help you understand?</Txt>
              <Txt style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, lineHeight: 20 }}>Ask in your own words. Every answer shows where it came from.</Txt>
            </LinearGradient>
            <View style={{ gap: space[3] }}>
              <Txt style={styles.label}>TRY ASKING</Txt>
              <Suggestions items={SUGGESTED} onAsk={send} />
            </View>
            <View style={styles.safety}>
              <StartlineIcon name="Lock" size={20} />
              <Txt style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>Please don’t share your UCI, case or passport number here. Startline doesn’t need them to help.</Txt>
            </View>
          </>
        ) : null}
        {turns.map((t) => (
          <View key={t.id} style={{ gap: space[4] }}>
            <Appear lift={14} style={{ alignItems: 'flex-end', gap: 4 }}>
              <View style={styles.question}>
                <Txt style={{ color: palette.white, fontSize: 14, lineHeight: 20 }}>{t.question}</Txt>
              </View>
              <Txt variant="caption" style={{ color: color.textSecondary }}>
                {t.time}
              </Txt>
            </Appear>
            {t.checking ? (
              <>
                <CheckingView result={t.result} place={placeLabel(profile)} />
                <Appear delay={150} style={styles.context}>
                  <Txt variant="cardTitle">Using your context</Txt>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {context.map((c) => (
                      <View key={c.label} style={styles.contextChip}>
                        {c.icon ? <StartlineIcon name={c.icon} size={14} /> : null}
                        <Txt style={styles.chipText}>{c.label}</Txt>
                      </View>
                    ))}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <StartlineIcon name="Lock" size={14} color={color.textSecondary} />
                    <Txt variant="caption" style={{ color: color.textSecondary }}>
                      Only used to find relevant sources
                    </Txt>
                  </View>
                </Appear>
              </>
            ) : (
              <AnswerView result={t.result} onAsk={send} asked={turns.map((x) => x.question)} />
            )}
          </View>
        ))}
        <DemoNotice text="Demo mode: answers are taken word for word from draft source summaries. No AI is used yet." />
      </ScrollView>
      <View style={[styles.composer, { bottom: Math.max(insets.bottom, space[3]) + 76 }]}>
        <View style={styles.field}>
          <TextInput
            ref={input}
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => send(text)}
            editable={!answering}
            placeholder={answering ? 'Startline is answering…' : 'Ask in your own words…'}
            placeholderTextColor={color.textSecondary}
            accessibilityLabel="Your question"
            returnKeyType="send"
            style={styles.input}
          />
          {/* Dictation is the keyboard's own microphone: this focuses the field so it can be used */}
          <Pressable accessibilityRole="button" accessibilityLabel="Dictate with your keyboard's microphone" onPress={() => input.current?.focus()} hitSlop={8}>
            <StartlineIcon name="Mic" size={20} color={color.textSecondary} />
          </Pressable>
        </View>
        <SendButton answering={answering} onPress={() => send(text)} />
      </View>
    </KeyboardAvoidingView>
  );
}

function RoundButton({ icon, label, onPress }: { icon: StartlineIconName; label: string; onPress: () => void }) {
  const { pressHandlers, pressStyle } = usePressScale(0.92);
  return (
    <AnimatedPressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} {...pressHandlers} style={[styles.round, pressStyle]}>
      <StartlineIcon name={icon} size={20} color={palette.ink} />
    </AnimatedPressable>
  );
}

function SendButton({ answering, onPress }: { answering: boolean; onPress: () => void }) {
  const { pressHandlers, pressStyle } = usePressScale(0.92);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={answering ? 'Startline is answering' : 'Send question'}
      accessibilityState={{ disabled: answering }}
      disabled={answering}
      onPress={onPress}
      {...pressHandlers}
      style={[styles.send, pressStyle]}
    >
      {answering ? <View style={styles.stop} /> : <StartlineIcon name="Send" size={24} color={palette.white} />}
    </AnimatedPressable>
  );
}

function Suggestions({ items, onAsk }: { items: string[]; onAsk: (q: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
      {items.map((q) => (
        <Pressable key={q} accessibilityRole="button" onPress={() => onAsk(q)} style={({ pressed }) => [styles.suggestion, pressed && { opacity: 0.85 }]}>
          <Txt style={styles.suggestionText}>{q}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

// The assistant's side of a turn: the sparkle tile beside a card.
function Assistant({ children, tone = 'surface' }: { children: React.ReactNode; tone?: 'surface' | 'urgent' }) {
  return (
    <View style={styles.assistant}>
      <View style={styles.tile32}>
        <StartlineIcon name="Sparkle" size={16} color={palette.white} />
      </View>
      <View style={[styles.card, tone === 'urgent' && { backgroundColor: color.warningSubtle, borderColor: color.warningSubtle }]}>{children}</View>
    </View>
  );
}

// The plan step that uses the same official source as the answer, if any.
function stepFor(result: AnswerResult) {
  if (result.kind !== 'answer') return undefined;
  const ids = new Set(result.citations.map((c) => c.sourceId));
  return Object.values(STEPS).find((s) => s.sourceIds.some((id) => ids.has(id)));
}

function AnswerView({ result, onAsk, asked }: { result: AnswerResult; onAsk: (q: string) => void; asked: string[] }) {
  const [feedback, setFeedback] = useState<'helpful' | 'not' | null>(null);
  if (result.kind === 'answer') {
    const step = stepFor(result);
    const followUps = SUGGESTED.filter((q) => !asked.includes(q)).slice(0, 3);
    const first = result.citations[0];
    return (
      <>
        <Appear lift={8}>
          <Assistant>
            <Txt variant="cardTitle">Startline</Txt>
            <Appear delay={120}>
              <Txt style={{ fontSize: 14, lineHeight: 20 }}>{result.text}</Txt>
            </Appear>
            <Appear delay={320} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {result.citations.map((c) => (
                <SourceChips key={c.sourceId} c={c} />
              ))}
            </Appear>
            {first ? (
              <Appear delay={420}>
                <PillButton label={`Open ${domain(first.url)}`} arrow onPress={() => Linking.openURL(first.url)} />
              </Appear>
            ) : null}
            <Txt style={{ fontSize: 12, lineHeight: 16 }}>General information, not legal advice. Always confirm with the provider.</Txt>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <FeedbackChip icon="Check" label="Helpful" on={feedback === 'helpful'} onPress={() => setFeedback(feedback === 'helpful' ? null : 'helpful')} />
              <FeedbackChip icon="Help" label="Not quite" on={feedback === 'not'} onPress={() => setFeedback(feedback === 'not' ? null : 'not')} />
            </View>
          </Assistant>
        </Appear>
        {step ? (
          <Appear delay={560}>
            <Pressable accessibilityRole="button" onPress={() => router.push(`/step/${step.id}`)} style={({ pressed }) => [styles.nextStep, pressed && { opacity: 0.9 }]}>
              <View style={styles.tile40}>
                <StartlineIcon name="Route" size={20} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="cardTitle">Turn this into a next step</Txt>
                <Txt variant="caption" style={{ color: color.textSecondary }}>
                  {step.title}
                </Txt>
              </View>
              <StartlineIcon name="Arrow right" size={20} />
            </Pressable>
          </Appear>
        ) : null}
        {followUps.length ? (
          <Appear delay={640} style={{ gap: space[3] }}>
            <Txt style={styles.label}>ASK A FOLLOW-UP</Txt>
            <Suggestions items={followUps} onAsk={onAsk} />
          </Appear>
        ) : null}
      </>
    );
  }
  const urgent = result.kind === 'urgent';
  return (
    <Appear lift={urgent ? 0 : 8} duration={urgent ? 200 : 420}>
      <Assistant tone={urgent ? 'urgent' : 'surface'}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] }}>
          <Txt variant="cardTitle">Startline</Txt>
          <View style={[styles.badge, urgent && { backgroundColor: palette.white }]}>
            <StartlineIcon name={urgent ? 'Shield' : 'Info'} size={14} color={color.warning} />
            <Txt style={[styles.chipText, { color: color.warning }]}>
              {urgent ? 'Get help now' : result.kind === 'personal' ? 'A person should look' : 'Not verified'}
            </Txt>
          </View>
        </View>
        <Txt style={{ fontSize: 14, lineHeight: 20 }}>{result.text}</Txt>
        {urgent ? (
          <View style={{ gap: space[2] }}>
            <PillButton label="Call 911" onPress={() => Linking.openURL('tel:911')} />
            <PillButton tone="secondary" label="Call 211" onPress={() => Linking.openURL('tel:211')} />
            <PillButton tone="ghost" label="See Help today" onPress={() => router.push('/help')} />
          </View>
        ) : (
          <PillButton label="Find a settlement worker" arrow onPress={() => router.push('/help')} />
        )}
      </Assistant>
    </Appear>
  );
}

function SourceChips({ c }: { c: Citation }) {
  return (
    <>
      <Pressable accessibilityRole="link" accessibilityLabel={`Open source: ${c.title}, ${c.publisher}`} onPress={() => Linking.openURL(c.url)} style={styles.chip}>
        <StartlineIcon name="External" size={14} color={color.textBrand} />
        <Txt style={styles.chipText}>{domain(c.url)}</Txt>
      </Pressable>
      <View style={styles.chip}>
        <Txt style={[styles.chipText, { color: c.reviewed ? color.textSecondary : color.warning }]}>
          {c.reviewed && c.lastChecked ? `Checked ${c.lastChecked}` : 'Not yet reviewed'}
        </Txt>
      </View>
    </>
  );
}

function FeedbackChip({ icon, label, on, onPress }: { icon: StartlineIconName; label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.chip, on && { backgroundColor: color.actionPrimary }]}>
      <Pop on={on}>
        <StartlineIcon name={icon} size={14} color={on ? palette.white : color.textBrand} />
      </Pop>
      <Txt style={[styles.chipText, on && { color: palette.white }]}>{label}</Txt>
    </Pressable>
  );
}

// "22 Ask / Thinking": the sources the answer uses resolve one by one. If
// nothing matches, it says so before the "Not verified" answer arrives.
function CheckingView({ result, place }: { result: AnswerResult; place: string }) {
  const rows =
    result.kind === 'answer'
      ? result.citations.map((c) => ({ id: c.sourceId, label: c.publisher, found: true }))
      : [{ id: 'none', label: `Checked sources for ${place}`, found: false }];
  const [resolved, setResolved] = useState(0);
  useEffect(() => {
    const timers = rows.map((_, i) => setTimeout(() => setResolved(i + 1), START_MS + (i + 1) * ROW_MS));
    return () => timers.forEach(clearTimeout);
  }, [rows.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Appear lift={8}>
      <View accessibilityLiveRegion="polite">
        <Assistant>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
            <Dots color={color.actionPrimary} />
            <Txt variant="cardTitle">Finding source information…</Txt>
          </View>
          {[266, 226, 160].map((w) => (
            <View key={w} style={[styles.skeleton, { width: `${Math.round((w / 266) * 100)}%` as `${number}%` }]} />
          ))}
          {rows.map((r, i) => {
            const done = resolved > i;
            return (
              <View key={r.id} style={styles.checkRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flex: 1 }}>
                  <Pop on={done}>
                    <StartlineIcon name={done ? (r.found ? 'Check' : 'Info') : 'Clock'} size={16} color={done ? (r.found ? color.success : color.warning) : color.textSecondary} />
                  </Pop>
                  <Txt style={[styles.chipText, { color: color.textPrimary, flex: 1 }]} numberOfLines={1}>
                    {r.label}
                  </Txt>
                </View>
                <Txt variant="caption" style={{ color: done ? (r.found ? color.success : color.warning) : color.textSecondary }}>
                  {done ? (r.found ? 'Found' : 'No match') : 'Checking…'}
                </Txt>
              </View>
            );
          })}
        </Assistant>
      </View>
    </Appear>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space[5], paddingBottom: space[2], backgroundColor: color.surfaceWarm },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  h24: { fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: color.textPrimary },
  tile44: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.actionPrimary, alignItems: 'center', justifyContent: 'center' },
  tile32: { width: 32, height: 32, borderRadius: 16, backgroundColor: color.actionPrimary, alignItems: 'center', justifyContent: 'center' },
  tile40: { width: 40, height: 40, borderRadius: 12, backgroundColor: palette.white, alignItems: 'center', justifyContent: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: palette.white, alignItems: 'center', justifyContent: 'center', ...shadow.card },
  intro: { borderRadius: 28, padding: space[5], gap: space[3] },
  label: { fontFamily: font.semibold, fontSize: 12, lineHeight: 16, color: color.textSecondary, letterSpacing: 0.4 },
  suggestion: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: palette.white, borderWidth: 1, borderColor: color.borderSubtle },
  suggestionText: { fontFamily: font.semibold, fontSize: 12, lineHeight: 16, color: color.textPrimary },
  safety: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3], paddingVertical: 12, paddingHorizontal: 16, borderRadius: 16, backgroundColor: color.surfaceSubtle },
  question: { maxWidth: '80%', backgroundColor: color.actionPrimary, borderRadius: 20, borderBottomRightRadius: 6, paddingVertical: 12, paddingHorizontal: 16 },
  assistant: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  card: { flex: 1, backgroundColor: palette.white, borderRadius: radius.card, borderWidth: 1, borderColor: color.borderSubtle, padding: space[4], gap: space[3] },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: color.surfaceSubtle },
  chipText: { fontFamily: font.semibold, fontSize: 12, lineHeight: 16, color: color.textBrand },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: color.warningSubtle },
  skeleton: { height: 10, borderRadius: 5, backgroundColor: color.surfaceSubtle },
  checkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3] },
  context: { borderRadius: radius.card, backgroundColor: color.brandSubtle, padding: space[4], gap: space[3] },
  contextChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: palette.white },
  nextStep: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.card, backgroundColor: color.brandSubtle },
  composer: { position: 'absolute', left: space[4], right: space[4], flexDirection: 'row', alignItems: 'center', gap: 10 },
  field: {
    flex: 1,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 20,
    paddingRight: 16,
    borderRadius: radius.pill,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: color.borderSubtle,
  },
  // The field's pill already shows focus; drop the browser's rectangle on web.
  input: { flex: 1, fontFamily: font.regular, fontSize: 14, color: color.textPrimary, minHeight: 44, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
  send: { width: 56, height: 56, borderRadius: 28, backgroundColor: color.actionPrimary, alignItems: 'center', justifyContent: 'center' },
  stop: { width: 16, height: 16, borderRadius: 4, backgroundColor: palette.white },
});
