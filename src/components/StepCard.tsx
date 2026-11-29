import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { View } from 'react-native';

import { stepPhoto } from '@/content/photos';
import { PlannedStep } from '@/logic/plan';
import { color, radius, space } from '@/theme/tokens';

import { Pop } from './motion';
import { Card, Chip, IconTile, Meta, Txt } from './ui';

export function StepCard({
  item,
  index,
  done,
  place,
  highlight = false,
}: {
  item: PlannedStep;
  index: number;
  done: boolean;
  place: string;
  highlight?: boolean;
}) {
  const { step } = item;
  return (
    <Card
      selected={highlight}
      onPress={() => router.push(`/step/${step.id}`)}
      accessibilityLabel={`Step ${index + 1}: ${step.title}. ${step.categoryLabel}. About ${step.minutes} minutes.${done ? ' Done.' : ''}`}
      style={{ flexDirection: 'row', gap: space[3], alignItems: 'center' }}
    >
      {done ? (
        <Pop on={done}>
          <IconTile icon="check" size={72} tint={color.successSubtle} />
        </Pop>
      ) : (
        <Image source={stepPhoto(step)} style={{ width: 72, height: 72, borderRadius: radius.lg }} contentFit="cover" accessible={false} />
      )}
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
          {highlight && !done ? <Chip tone="solid" label="Start here" style={{ alignSelf: 'center' }} /> : <Chip tone={done ? 'neutral' : 'brand'} label={done ? 'Done' : `Step ${index + 1}`} style={{ alignSelf: 'center' }} />}
          <Txt variant="caption" style={{ color: color.textSecondary }}>
            {step.categoryLabel}
          </Txt>
        </View>
        <Txt variant="cardTitle" style={done ? { color: color.textSecondary, textDecorationLine: 'line-through' } : undefined}>
          {step.title}
        </Txt>
        <View style={{ flexDirection: 'row', gap: space[3] }}>
          <Meta icon="clock" label={`About ${step.minutes} min`} />
          <Meta icon="map-pin" label={place} />
        </View>
      </View>
      <Feather name="chevron-right" size={20} color={color.textSecondary} />
    </Card>
  );
}
