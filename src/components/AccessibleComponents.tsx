import React, { memo } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import type { OrderDTO, OrderStatus } from '../types/dto';
import { DESIGN_TOKENS } from '../theme/designTokens';

const STATUS_LABELS: Record<OrderStatus, string> = {
  queued: 'ANTRE',
  processing: 'DIPROSES',
  ready: 'SIAP',
  completed: 'SELESAI',
};

/**
 * Displays order status badge with explicit single-line rendering and accessible label,
 * fixing the mid-word clipping issue ("DIPROSE/S") observed in Stitch mockups.
 */
export const StatusBadge = memo(function StatusBadge({ status }: { status: OrderStatus }) {
  const label = STATUS_LABELS[status];
  return (
    <View
      style={styles.badge}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Status pesanan ${label}`}
    >
      <Text style={styles.badgeText} numberOfLines={1} allowFontScaling>
        {label}
      </Text>
    </View>
  );
});

interface AccessibleButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  hint?: string;
}

/**
 * Primary CTA button enforcing WCAG >= 48dp minimum touch target and TalkBack/VoiceOver metadata.
 */
export function AccessibleButton({ label, onPress, disabled = false, hint }: AccessibleButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text style={styles.buttonText} allowFontScaling>
        {label}
      </Text>
    </Pressable>
  );
}

const OrderCard = memo(function OrderCard({ item }: { item: OrderDTO }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.orderCode}>{item.order_code}</Text>
        <StatusBadge status={item.status} />
      </View>
      <Text style={styles.metaText}>
        Rp {item.total_price.toLocaleString('id-ID')}
      </Text>
    </View>
  );
});

/**
 * Virtualized order list using FlatList + memoized rows to keep scrolling at 60 FPS
 * and avoid UI thread jank on long order histories.
 */
export function OrderHistoryList({ orders }: { orders: OrderDTO[] }) {
  const renderItem = ({ item }: ListRenderItemInfo<OrderDTO>) => <OrderCard item={item} />;
  return (
    <FlatList
      data={orders}
      keyExtractor={(item) => String(item.id)}
      renderItem={renderItem}
      initialNumToRender={8}
      windowSize={5}
      removeClippedSubviews
    />
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: DESIGN_TOKENS.colors.surface,
    borderColor: DESIGN_TOKENS.colors.primaryAccent,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    minWidth: 88,
    alignItems: 'center',
  },
  badgeText: {
    color: DESIGN_TOKENS.colors.primaryAccent,
    fontSize: 12,
    fontWeight: '700',
  },
  button: {
    minHeight: DESIGN_TOKENS.accessibility.minTouchTargetDp,
    backgroundColor: DESIGN_TOKENS.colors.primaryButton,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    color: DESIGN_TOKENS.colors.background,
    fontSize: 15,
    fontWeight: '700',
  },
  card: {
    backgroundColor: DESIGN_TOKENS.colors.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  orderCode: {
    color: DESIGN_TOKENS.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  metaText: {
    color: DESIGN_TOKENS.colors.textMuted,
    marginTop: 8,
    fontSize: 14,
  },
});
