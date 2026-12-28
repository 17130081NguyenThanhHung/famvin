import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CMS_MEDIA_POINTER_PREFIX,
  extractMediaShardsFromPayload,
  readMediaShardManifest,
  rehydrateMediaShardsIntoPayload,
} from './cms-media-sharding';

test('extractMediaShardsFromPayload offloads data URLs into bounded shards and rehydrates losslessly', () => {
  const bigImgA = `data:image/jpeg;base64,${'A'.repeat(200_000)}`;
  const bigImgB = `data:image/jpeg;base64,${'B'.repeat(200_000)}`;
  const bigImgC = `data:image/webp;base64,${'C'.repeat(120_000)}`;

  const payload = {
    version: 173,
    saints: [
      { id: 'st-vincent', portraitUrl: bigImgA },
      { id: 'st-louise', portraitUrl: '/assets/louise.jpg' },
      { id: 'st-catherine', portraitUrl: bigImgB },
    ],
    superiors: [
      { id: 'sup-1', portraitUrl: bigImgC },
      { id: 'sup-2', portraitUrl: 'https://example.org/sup2.jpg' },
    ],
  };

  const { slimPayload, shards, manifest } = extractMediaShardsFromPayload(payload, 350_000);

  // Split into 2 shards because A (200k) + B (200k) > 350k
  assert.equal(shards.length, 2);
  assert.equal(manifest.length, 2);
  assert.equal(shards[0].id, 'media_portraits_0');
  assert.equal(shards[1].id, 'media_portraits_1');

  // Slim payload has pointers instead of base64 blobs
  const slimSaints = slimPayload.saints as Array<{ id: string; portraitUrl?: string }>;
  assert.equal(slimSaints[0].portraitUrl, `${CMS_MEDIA_POINTER_PREFIX}saint/st-vincent`);
  assert.equal(slimSaints[1].portraitUrl, '/assets/louise.jpg');
  assert.equal(slimSaints[2].portraitUrl, `${CMS_MEDIA_POINTER_PREFIX}saint/st-catherine`);

  const parsedManifest = readMediaShardManifest(slimPayload);
  assert.deepEqual(parsedManifest, manifest);

  // Rehydrate from shards
  const shardMap: Record<string, Record<string, string>> = {};
  for (const s of shards) {
    shardMap[s.id] = s.entries;
  }
  const restored = rehydrateMediaShardsIntoPayload(slimPayload, shardMap);
  assert.equal('mediaShardManifest' in restored, false);
  const restoredSaints = restored.saints as Array<{ id: string; portraitUrl?: string }>;
  const restoredSuperiors = restored.superiors as Array<{ id: string; portraitUrl?: string }>;
  assert.equal(restoredSaints[0].portraitUrl, bigImgA);
  assert.equal(restoredSaints[1].portraitUrl, '/assets/louise.jpg');
  assert.equal(restoredSaints[2].portraitUrl, bigImgB);
  assert.equal(restoredSuperiors[0].portraitUrl, bigImgC);
  assert.equal(restoredSuperiors[1].portraitUrl, 'https://example.org/sup2.jpg');
});

test('extractMediaShardsFromPayload leaves payloads without base64 data URLs untouched', () => {
  const payload = {
    version: 10,
    saints: [{ id: 'st-vincent', portraitUrl: '/assets/vincent.jpg' }],
    superiors: [],
  };

  const { slimPayload, shards, manifest } = extractMediaShardsFromPayload(payload);
  assert.equal(shards.length, 0);
  assert.equal(manifest.length, 0);
  assert.equal('mediaShardManifest' in slimPayload, false);
});

test('extractMediaShardsFromPayload shards and rehydrates pageBanners inline data URLs', () => {
  const bannerImg = `data:image/webp;base64,${'D'.repeat(180_000)}`;
  const payload = {
    version: 175,
    saints: [],
    superiors: [],
    pageBanners: {
      heritage: {
        imageUrl: bannerImg,
        imagePosition: 'top',
        translations: { vi: { title: '{{totalSaints}} Vị Thánh' } },
      },
      prayers: {
        imageUrl: 'https://example.org/prayers-banner.jpg',
      },
    },
  };

  const { slimPayload, shards } = extractMediaShardsFromPayload(payload, 350_000);
  assert.equal(shards.length, 1);

  const slimBanners = slimPayload.pageBanners as Record<string, { imageUrl?: string }>;
  assert.equal(slimBanners.heritage.imageUrl, `${CMS_MEDIA_POINTER_PREFIX}banner/heritage`);
  assert.equal(slimBanners.prayers.imageUrl, 'https://example.org/prayers-banner.jpg');

  const shardMap: Record<string, Record<string, string>> = {
    [shards[0].id]: shards[0].entries,
  };
  const restored = rehydrateMediaShardsIntoPayload(slimPayload, shardMap);
  const restoredBanners = restored.pageBanners as Record<string, { imageUrl?: string }>;
  assert.equal(restoredBanners.heritage.imageUrl, bannerImg);
  assert.equal(restoredBanners.prayers.imageUrl, 'https://example.org/prayers-banner.jpg');
});

test('rehydrateMediaShardsIntoPayload NEVER deletes portraitUrl/imageUrl on missing shards and preserves localSnap fallback URLs', () => {
  const localPortrait = 'data:image/webp;base64,LOCALFALLBACKPORTRAIT';
  const localBanner = 'data:image/webp;base64,LOCALFALLBACKBANNER';
  const slimPayload = {
    version: 180,
    saints: [
      { id: 'st-vincent', portraitUrl: `${CMS_MEDIA_POINTER_PREFIX}saint/st-vincent` },
      { id: 'st-louise', portraitUrl: `${CMS_MEDIA_POINTER_PREFIX}saint/st-louise` },
    ],
    superiors: [{ id: 'sup-1', portraitUrl: `${CMS_MEDIA_POINTER_PREFIX}superior/sup-1` }],
    pageBanners: {
      liturgy: { imageUrl: `${CMS_MEDIA_POINTER_PREFIX}banner/liturgy` },
    },
  };
  const fallbackLocalSnap = {
    saints: [{ id: 'st-vincent', portraitUrl: localPortrait }],
    pageBanners: { liturgy: { imageUrl: localBanner } },
  };

  // All shards missing (empty shardEntriesById): must fall back to localSnap and NEVER delete/blank unresolved pointers
  const restored = rehydrateMediaShardsIntoPayload(slimPayload, {}, fallbackLocalSnap);
  const saints = restored.saints as Array<{ id: string; portraitUrl?: string }>;
  const superiors = restored.superiors as Array<{ id: string; portraitUrl?: string }>;
  const banners = restored.pageBanners as Record<string, { imageUrl?: string }>;

  assert.equal(saints[0].portraitUrl, localPortrait);
  assert.equal(saints[1].portraitUrl, `${CMS_MEDIA_POINTER_PREFIX}saint/st-louise`);
  assert.notEqual(saints[1].portraitUrl, '');
  assert.equal(superiors[0].portraitUrl, `${CMS_MEDIA_POINTER_PREFIX}superior/sup-1`);
  assert.equal(banners.liturgy.imageUrl, localBanner);
});


