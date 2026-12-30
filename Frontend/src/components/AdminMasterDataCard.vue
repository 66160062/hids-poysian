<template>
  <q-card
    flat
    bordered
    tabindex="0"
    role="button"
    class="master-card cursor-pointer"
    v-ripple
    @click="$emit('open')"
    @keyup.enter="$emit('open')"
  >
    <q-card-section class="q-pa-md">
      <div class="row justify-between items-center q-mb-sm no-wrap">
        <div
          class="text-weight-bold text-dark ellipsis col"
          style="font-size: 17px"
        >
          {{ title }}
        </div>
        <div class="row items-center no-wrap q-gutter-x-sm q-ml-sm">
          <q-badge v-if="badge" class="status-badge" :class="badgeClass || 'tone-badge'">
            {{ badge }}
          </q-badge>
          <q-btn
            flat
            round
            dense
            icon="more_vert"
            color="grey-8"
            class="menu-trigger-btn"
            style="margin-right: -8px"
            @click.stop
          >
            <q-menu
              auto-close
              anchor="bottom right"
              self="top right"
              class="action-menu"
              transition-show="jump-down"
              transition-hide="jump-up"
            >
              <q-list class="action-menu-list">
                <q-item clickable v-ripple class="action-menu-item" @click="$emit('edit')">
                  <q-item-section avatar class="action-menu-avatar">
                    <div class="icon-chip icon-chip--primary">
                      <q-icon name="edit" size="18px" />
                    </div>
                  </q-item-section>
                  <q-item-section class="text-weight-medium">{{ t('adminManage.masterData.editItem') }}</q-item-section>
                </q-item>
                <q-item clickable v-ripple class="action-menu-item action-menu-item--danger" @click="$emit('delete')">
                  <q-item-section avatar class="action-menu-avatar">
                    <div class="icon-chip icon-chip--danger">
                      <q-icon name="delete" size="18px" />
                    </div>
                  </q-item-section>
                  <q-item-section class="text-weight-medium text-negative">{{ t('adminManage.masterData.deleteItem') }}</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </q-btn>
        </div>
      </div>

      <div class="row items-center text-grey-7" style="font-size: 13px">
        <q-icon :name="subtitleIcon" size="16px" class="q-mr-sm" />
        <span class="ellipsis" style="max-width: 80%">{{ subtitle || '-' }}</span>
      </div>
    </q-card-section>

    <q-separator color="grey-2" inset />

    <q-card-actions class="row items-center justify-between q-px-md q-py-sm">
      <div class="row q-gutter-x-sm items-center">
        <q-badge class="tag-badge tone-badge">#{{ id }}</q-badge>
        <slot name="tags" />
      </div>
      <slot name="action" />
    </q-card-actions>
  </q-card>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

withDefaults(
  defineProps<{
    title: string;
    subtitle?: string | null | undefined;
    subtitleIcon?: string;
    id: number | string;
    badge?: string;
    badgeClass?: string;
  }>(),
  {
    subtitle: '',
    subtitleIcon: 'translate',
    badge: '',
    badgeClass: '',
  },
);

defineEmits<{
  (e: 'open'): void;
  (e: 'edit'): void;
  (e: 'delete'): void;
}>();
</script>

<style scoped lang="scss" src="./AdminMasterDataCard.scss" />

<style>
.action-menu {
  border-radius: 14px !important;
  box-shadow: 0 10px 28px rgba(17, 24, 39, 0.14) !important;
  overflow: hidden;
}
</style>
