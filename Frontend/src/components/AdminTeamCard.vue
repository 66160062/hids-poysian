<template>
  <q-card
    flat
    bordered
    tabindex="0"
    role="button"
    class="team-card cursor-pointer"
    v-ripple
    @click="$emit('edit', team)"
    @keyup.enter="$emit('edit', team)"
  >
    <q-card-section class="q-pa-md">
      <div class="row justify-between items-center q-mb-sm">
        <div
          class="text-weight-bold text-dark ellipsis"
          style="font-size: 17px; max-width: 50%"
        >
          {{ team.team_name }}
        </div>
        <div class="row items-center q-gutter-x-sm">
          <q-badge
            class="status-badge"
            :class="memberCount > 0 ? 'bg-blue-1 text-blue-9' : 'bg-grey-3 text-grey-8'"
          >
            {{ t('components.adminTeamCard.memberCount', { n: memberCount }) }}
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
                <q-item clickable v-ripple class="action-menu-item" @click="$emit('edit', team)">
                  <q-item-section avatar class="action-menu-avatar">
                    <div class="icon-chip icon-chip--primary">
                      <q-icon name="edit" size="18px" />
                    </div>
                  </q-item-section>
                  <q-item-section class="text-weight-medium">{{ t('components.adminTeamCard.edit') }}</q-item-section>
                </q-item>
                <q-item clickable v-ripple class="action-menu-item action-menu-item--danger" @click="$emit('delete', team)">
                  <q-item-section avatar class="action-menu-avatar">
                    <div class="icon-chip icon-chip--danger">
                      <q-icon name="block" size="18px" />
                    </div>
                  </q-item-section>
                  <q-item-section class="text-weight-medium text-negative"
                    >{{ t('components.adminTeamCard.deactivate') }}</q-item-section
                  >
                </q-item>
              </q-list>
            </q-menu>
          </q-btn>
        </div>
      </div>

      <div class="row items-center text-grey-7" style="font-size: 13px">
        <q-icon name="phone" size="16px" class="q-mr-sm" />
        <span class="ellipsis" style="max-width: 80%">{{ team.contact_info || '-' }}</span>
      </div>
    </q-card-section>

    <q-separator color="grey-2" inset />

    <q-card-actions class="row items-center q-px-md q-py-sm">
      <div class="row q-gutter-x-sm">
        <q-badge color="grey-2" text-color="grey-8" class="tag-badge">
          #{{ team.team_Id }}
        </q-badge>
        <q-badge v-if="team.branch?.branchName" color="blue-1" text-color="blue-9" class="tag-badge">
          <q-icon name="store" size="14px" class="q-mr-xs" /> {{ team.branch.branchName }}
        </q-badge>
      </div>
    </q-card-actions>
  </q-card>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { Team } from 'src/models';

const { t } = useI18n();

defineProps({
  team: {
    type: Object as () => Team,
    required: true,
  },
  memberCount: {
    type: Number,
    default: 0
  }
});

defineEmits(['edit', 'delete']);
</script>

<style scoped lang="scss" src="./AdminTeamCard.scss" />

<style>
.action-menu {
  border-radius: 14px !important;
  box-shadow: 0 10px 28px rgba(17, 24, 39, 0.14) !important;
  overflow: hidden;
}
</style>
