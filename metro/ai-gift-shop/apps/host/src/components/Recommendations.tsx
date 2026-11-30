import type {RecommendationsProps} from '@ai-gift-shop/contracts';
import {APP_COLORS, BoundaryFrame, useTheme} from '@ai-gift-shop/ui';
import {useNavigation} from '@react-navigation/native';
import React from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import {useBoundaries} from '../boundaries';
import type {RootNavigation} from '../navigation';

const RemoteRecommendations = React.lazy(
  () => import('gift_recommendations/Recommendations'),
);

type Props = Pick<
  RecommendationsProps,
  'productId' | 'excludeProductIds' | 'title'
>;

/**
 * Where the Host places the recommendations remote. The remote gets per-placement props and a
 * callback; opening a product stays the Host's job, so the remote never touches navigation.
 * While the remote downloads, or if it fails, a placeholder of the same height holds its place.
 */
export function Recommendations(props: Props) {
  const navigation = useNavigation<RootNavigation>();
  const {show} = useBoundaries();
  return (
    <RemoteErrorBoundary title={props.title}>
      <React.Suspense
        fallback={<Placeholder title={props.title} state="loading" />}>
        <RemoteRecommendations
          {...props}
          showBoundary={show}
          onSelectProduct={productId => navigation.push('Product', {productId})}
        />
      </React.Suspense>
    </RemoteErrorBoundary>
  );
}

class RemoteErrorBoundary extends React.Component<
  {title: string; children: React.ReactNode},
  {failed: boolean}
> {
  state = {failed: false};

  static getDerivedStateFromError() {
    return {failed: true};
  }

  componentDidCatch(error: Error) {
    console.error('[gift_host] gift_recommendations failed', error);
  }

  render() {
    return this.state.failed ? (
      <Placeholder title={this.props.title} state="failed" />
    ) : (
      this.props.children
    );
  }
}

function Placeholder({
  title,
  state,
}: {
  title: string;
  state: 'loading' | 'failed';
}) {
  const theme = useTheme();
  const {show} = useBoundaries();
  return (
    <BoundaryFrame app="gift_recommendations" show={show}>
      <View style={styles.body} testID={`gift_recommendations-${state}`}>
        <Text style={[styles.title, {color: theme.text}]}>{title}</Text>
        <View style={[styles.tile, {backgroundColor: theme.surfaceMuted}]}>
          {state === 'loading' ? (
            <ActivityIndicator color={APP_COLORS.gift_recommendations} />
          ) : (
            <Text style={[styles.message, {color: theme.textMuted}]}>
              Recommendations are unavailable right now.
            </Text>
          )}
        </View>
      </View>
    </BoundaryFrame>
  );
}

const styles = StyleSheet.create({
  body: {paddingVertical: 14},
  title: {fontSize: 18, fontWeight: '800', marginHorizontal: 14},
  // Matches the remote's card row: 210pt cards plus the row's padding.
  tile: {
    height: 226,
    marginTop: 12,
    marginHorizontal: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {fontSize: 13},
});
