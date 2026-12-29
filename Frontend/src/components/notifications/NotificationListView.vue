<template>
  <!-- Inspector uses a standalone q-layout; Admin renders inside AdminScreen's q-layout -->
  <q-layout v-if="role === 'inspector'" view="lHh Lpr lFf" class="bg-grey-1">
    <q-header class="bg-white text-dark">
      <q-toolbar class="q-px-sm">
        <q-btn
          flat
          round
          dense
          icon="chevron_left"
          color="primary"
          :aria-label="t('adminManage.notifications.back')"
          @click="router.back"
        />
        <q-space />
        <q-toolbar-title class="text-center text-weight-bold text-body1 absolute-center">
          {{ t('adminManage.notifications.title') }}
        </q-toolbar-title>
        <q-space />
        <q-btn
          flat
          color="primary"
          :label="t('adminManage.notifications.markAllRead')"
          class="text-weight-bold"
          @click="markAllAsRead"
        />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <q-page class="notifications-page bg-grey-1">
        <div class="q-px-md q-pt-lg">
          <!-- Search + Filter -->
          <div class="row q-gutter-x-sm no-wrap items-center q-mb-md">
            <q-input
              v-model="searchTerm"
              dense
              borderless
              rounded
              :placeholder="t('adminManage.notifications.searchPlaceholder')"
              class="search-input col"
              hide-bottom-space
            >
              <template #prepend>
                <q-icon name="search" color="grey-7" />
              </template>
              <template v-if="searchTerm" #append>
                <q-icon name="close" class="cursor-pointer" @click="searchTerm = ''" />
              </template>
            </q-input>

            <q-btn
              round
              unelevated
              :color="activeFilterCount > 0 ? 'primary' : 'white'"
              :text-color="activeFilterCount > 0 ? 'white' : 'primary'"
              icon="tune"
              class="filter-btn"
              :class="{ 'filter-btn-outlined': activeFilterCount === 0 }"
              @click="showFilter = true"
            >
              <q-badge v-if="activeFilterCount > 0" color="red" floating rounded class="filter-badge">
                {{ activeFilterCount }}
              </q-badge>
            </q-btn>
          </div>

          <!-- Notifications List -->
          <div class="notifications-wrapper">
            <div v-if="filteredNotifications.length === 0" class="text-center text-grey-6 q-pa-xl">
              <q-icon name="notifications_none" size="40px" color="grey-4" class="q-mb-sm" />
              <div>{{ t('adminManage.notifications.noResults') }}</div>
            </div>

            <div v-else class="notifications-list q-gutter-y-sm q-pb-xl">
              <q-card
                v-for="item in filteredNotifications"
                :key="item.notificationId"
                flat
                bordered
                v-ripple
                class="notification-card card-stagger"
                :class="{ 'unread-card': !item.isRead }"
                clickable
                @click="openDetail(item)"
              >
                <q-card-section class="row no-wrap items-start q-pa-md">
                  <div class="notif-avatar">
                    <q-icon
                      :name="item.type === 'alert' ? 'warning' : 'info'"
                      :color="item.type === 'alert' ? 'orange-8' : 'blue-8'"
                      size="22px"
                    />
                  </div>

                  <div class="col q-ml-md min-width-0">
                    <div class="row no-wrap items-start">
                      <div class="col notif-message" :class="{ 'text-weight-bold': !item.isRead }">
                        {{ notificationText(item) }}
                      </div>
                      <q-icon
                        v-if="!item.isRead"
                        name="fiber_manual_record"
                        color="primary"
                        size="9px"
                        class="q-ml-sm q-mt-xs unread-dot"
                      />
                    </div>

                    <div class="row items-center justify-between q-mt-sm">
                      <div class="row items-center text-grey-6 notif-meta">
                        <q-icon name="schedule" size="14px" class="q-mr-xs" />
                        {{ formatDate(item.createdAt) }}
                      </div>

                      <q-btn
                        flat
                        round
                        dense
                        icon="more_vert"
                        color="grey-8"
                        class="menu-trigger-btn"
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
                            <q-item clickable v-ripple class="action-menu-item" @click="toggleRead(item)">
                              <q-item-section avatar class="action-menu-avatar">
                                <div class="icon-chip icon-chip--primary">
                                  <q-icon :name="!item.isRead ? 'done' : 'undo'" size="18px" />
                                </div>
                              </q-item-section>
                              <q-item-section class="text-weight-medium">
                                {{ !item.isRead ? t('adminManage.notifications.markAsRead') : t('adminManage.notifications.markAsUnread') }}
                              </q-item-section>
                            </q-item>
                            <q-item
                              clickable
                              v-ripple
                              class="action-menu-item action-menu-item--danger"
                              @click="deleteNotification(item.notificationId)"
                            >
                              <q-item-section avatar class="action-menu-avatar">
                                <div class="icon-chip icon-chip--danger">
                                  <q-icon name="delete" size="18px" />
                                </div>
                              </q-item-section>
                              <q-item-section class="text-weight-medium">
                                {{ t('adminManage.notifications.delete') }}
                              </q-item-section>
                            </q-item>
                          </q-list>
                        </q-menu>
                      </q-btn>
                    </div>
                  </div>
                </q-card-section>
              </q-card>
            </div>
          </div>
        </div>
      </q-page>
    </q-page-container>
  </q-layout>

  <q-page v-else class="notifications-page bg-grey-1">
    <div class="header-bar bg-white row items-center justify-between q-px-md q-py-sm sticky-top">
      <q-btn
        flat
        round
        dense
        icon="chevron_left"
        color="primary"
        :aria-label="t('adminManage.notifications.back')"
        @click="router.back"
      />
      <div class="text-center text-weight-bold text-body1">
        {{ t('adminManage.notifications.title') }}
      </div>
      <q-btn
        flat
        color="primary"
        :label="t('adminManage.notifications.markAllRead')"
        class="text-weight-bold"
        @click="markAllAsRead"
      />
    </div>

    <div class="q-px-md q-pt-lg">
      <!-- Search + Filter -->
      <div class="row q-gutter-x-sm no-wrap items-center q-mb-md">
        <q-input
          v-model="searchTerm"
          dense
          borderless
          rounded
          :placeholder="t('adminManage.notifications.searchPlaceholder')"
          class="search-input col"
          hide-bottom-space
        >
          <template #prepend>
            <q-icon name="search" color="grey-7" />
          </template>
          <template v-if="searchTerm" #append>
            <q-icon name="close" class="cursor-pointer" @click="searchTerm = ''" />
          </template>
        </q-input>

        <q-btn
          round
          unelevated
          :color="activeFilterCount > 0 ? 'primary' : 'white'"
          :text-color="activeFilterCount > 0 ? 'white' : 'primary'"
          icon="tune"
          class="filter-btn"
          :class="{ 'filter-btn-outlined': activeFilterCount === 0 }"
          @click="showFilter = true"
        >
          <q-badge v-if="activeFilterCount > 0" color="red" floating rounded class="filter-badge">
            {{ activeFilterCount }}
          </q-badge>
        </q-btn>
      </div>

      <!-- Notifications List -->
      <div class="notifications-wrapper">
        <div v-if="filteredNotifications.length === 0" class="text-center text-grey-6 q-pa-xl">
          <q-icon name="notifications_none" size="40px" color="grey-4" class="q-mb-sm" />
          <div>{{ t('adminManage.notifications.noResults') }}</div>
        </div>

        <div v-else class="notifications-list q-gutter-y-sm q-pb-xl">
          <q-card
            v-for="item in filteredNotifications"
            :key="item.notificationId"
            flat
            bordered
            v-ripple
            class="notification-card card-stagger"
            :class="{ 'unread-card': !item.isRead }"
            clickable
            @click="openDetail(item)"
          >
            <q-card-section class="row no-wrap items-start q-pa-md">
              <div class="notif-avatar">
                <q-icon
                  :name="item.type === 'alert' ? 'warning' : 'info'"
                  :color="item.type === 'alert' ? 'orange-8' : 'blue-8'"
                  size="22px"
                />
              </div>

              <div class="col q-ml-md min-width-0">
                <div class="row no-wrap items-start">
                  <div class="col notif-message" :class="{ 'text-weight-bold': !item.isRead }">
                    {{ notificationText(item) }}
                  </div>
                  <q-icon
                    v-if="!item.isRead"
                    name="fiber_manual_record"
                    color="primary"
                    size="9px"
                    class="q-ml-sm q-mt-xs unread-dot"
                  />
                </div>

                <div class="row items-center justify-between q-mt-sm">
                  <div class="row items-center text-grey-6 notif-meta">
                    <q-icon name="schedule" size="14px" class="q-mr-xs" />
                    {{ formatDate(item.createdAt) }}
                  </div>

                  <q-btn
                    flat
                    round
                    dense
                    icon="more_vert"
                    color="grey-8"
                    class="menu-trigger-btn"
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
                        <q-item clickable v-ripple class="action-menu-item" @click="toggleRead(item)">
                          <q-item-section avatar class="action-menu-avatar">
                            <div class="icon-chip icon-chip--primary">
                              <q-icon :name="!item.isRead ? 'done' : 'undo'" size="18px" />
                            </div>
                          </q-item-section>
                          <q-item-section class="text-weight-medium">
                            {{ !item.isRead ? t('adminManage.notifications.markAsRead') : t('adminManage.notifications.markAsUnread') }}
                          </q-item-section>
                        </q-item>
                        <q-item
                          clickable
                          v-ripple
                          class="action-menu-item action-menu-item--danger"
                          @click="deleteNotification(item.notificationId)"
                        >
                          <q-item-section avatar class="action-menu-avatar">
                            <div class="icon-chip icon-chip--danger">
                              <q-icon name="delete" size="18px" />
                            </div>
                          </q-item-section>
                          <q-item-section class="text-weight-medium">
                            {{ t('adminManage.notifications.delete') }}
                          </q-item-section>
                        </q-item>
                      </q-list>
                    </q-menu>
                  </q-btn>
                </div>
              </div>
            </q-card-section>
          </q-card>
        </div>
      </div>
    </div>
  </q-page>

  <!-- Filter Dialog -->
  <q-dialog
    v-model="showFilter"
    position="bottom"
    transition-show="sheet-in"
    transition-hide="sheet-out"
  >
    <q-card class="filter-sheet-card q-pa-lg">
      <div class="sheet-handle" />
      <div class="row items-center justify-between q-mb-lg">
        <div class="text-h6 text-weight-bold text-dark">{{ t('adminManage.notifications.filterTitle') }}</div>
        <div class="row items-center">
          <q-btn
            v-if="activeFilterCount > 0"
            flat
            dense
            no-caps
            color="negative"
            :label="t('adminManage.notifications.clearAll')"
            class="q-mr-sm"
            @click="resetFilter"
          />
          <q-btn flat round dense icon="close" color="grey-6" v-close-popup />
        </div>
      </div>

      <div class="filter-scroll">
        <div class="text-weight-medium text-grey-8 q-mb-sm filter-section-label">
          {{ t('adminManage.notifications.sortLabel') }}
        </div>
        <div class="row q-gutter-sm q-mb-lg">
          <q-btn
            v-for="opt in sortOptions"
            :key="opt.value"
            unelevated
            rounded
            no-caps
            :color="sortOrder === opt.value ? 'primary' : 'grey-2'"
            :text-color="sortOrder === opt.value ? 'white' : 'grey-8'"
            class="filter-toggle-btn"
            @click="sortOrder = opt.value"
          >
            <span class="text-weight-medium q-px-sm">{{ opt.label }}</span>
          </q-btn>
        </div>

        <div class="text-weight-medium text-grey-8 q-mb-sm filter-section-label">
          {{ t('adminManage.notifications.typeLabel') }}
        </div>
        <div class="row q-gutter-sm q-mb-lg">
          <q-btn
            v-for="opt in typeOptions"
            :key="opt.value"
            unelevated
            rounded
            no-caps
            :color="selectedType === opt.value ? 'primary' : 'grey-2'"
            :text-color="selectedType === opt.value ? 'white' : 'grey-8'"
            class="filter-toggle-btn"
            @click="selectedType = opt.value"
          >
            <span class="text-weight-medium q-px-sm">{{ opt.label }}</span>
          </q-btn>
        </div>

        <div class="text-weight-medium text-grey-8 q-mb-sm filter-section-label">
          {{ t('adminManage.notifications.statusFilterLabel') }}
        </div>
        <div class="row q-gutter-sm q-mb-lg">
          <q-btn
            v-for="f in filters"
            :key="f.value"
            unelevated
            rounded
            no-caps
            :color="activeFilter === f.value ? 'primary' : 'grey-2'"
            :text-color="activeFilter === f.value ? 'white' : 'grey-8'"
            class="filter-toggle-btn"
            @click="activeFilter = f.value"
          >
            <span class="text-weight-medium q-px-sm">{{ f.label }}</span>
            <q-badge
              v-if="f.count !== undefined"
              :class="activeFilter === f.value ? 'bg-white text-primary' : 'bg-grey-3 text-grey-8'"
              class="q-ml-sm count-badge"
            >
              {{ f.count }}
            </q-badge>
          </q-btn>
        </div>
      </div>

      <q-btn
        unelevated
        rounded
        color="primary"
        :label="t('adminManage.notifications.search')"
        class="full-width text-weight-bold filter-submit-btn"
        v-close-popup
      />
    </q-card>
  </q-dialog>

  <!-- Detail Dialog -->
  <q-dialog v-model="showDetailDialog" maximized>
    <q-card class="notification-detail-dialog">
      <q-bar class="bg-primary text-white">
        <q-space />
        <q-btn icon="close" flat round dense @click="showDetailDialog = false" />
      </q-bar>

      <q-scroll-area class="detail-scroll-area">
        <q-card-section v-if="selectedNotification" class="q-pa-lg">
          <div class="q-mb-lg">
            <div class="row items-center q-mb-md">
              <q-badge
                :color="selectedNotification.type === 'alert' ? 'orange-1' : 'blue-1'"
                :text-color="selectedNotification.type === 'alert' ? 'orange-8' : 'blue-8'"
                class="tag-badge"
              >
                <q-icon
                  :name="selectedNotification.type === 'alert' ? 'warning' : 'info'"
                  size="16px"
                  class="q-mr-xs"
                />
                {{
                  selectedNotification.type === 'alert'
                    ? t('adminManage.notifications.typeAlert')
                    : t('adminManage.notifications.typeInfo')
                }}
              </q-badge>
              <q-space />
              <q-badge
                :class="!selectedNotification.isRead ? 'bg-blue-1 text-primary' : 'bg-grey-2 text-grey-8'"
                class="status-badge"
              >
                {{
                  !selectedNotification.isRead
                    ? t('adminManage.notifications.statusUnread')
                    : t('adminManage.notifications.statusRead')
                }}
              </q-badge>
            </div>

            <div class="text-h5 text-weight-bold text-dark q-mb-md">
              {{ notificationText(selectedNotification) }}
            </div>

            <div class="row items-center text-grey-6 q-mb-lg detail-date">
              <q-icon name="calendar_today" size="20px" class="q-mr-sm" />
              {{ formatDate(selectedNotification.createdAt) }}
            </div>
          </div>

          <q-separator class="q-mb-lg" />

          <div class="row q-gutter-sm">
            <q-btn
              flat
              rounded
              class="col bg-blue-1 text-primary"
              :icon="!selectedNotification.isRead ? 'done' : 'undo'"
              :label="
                !selectedNotification.isRead
                  ? t('adminManage.notifications.markAsRead')
                  : t('adminManage.notifications.markAsUnread')
              "
              @click="toggleRead(selectedNotification)"
            />
            <q-btn
              flat
              rounded
              class="col bg-red-1 text-negative"
              icon="delete"
              :label="t('adminManage.notifications.delete')"
              @click="deleteAndClose"
            />
          </div>
        </q-card-section>
      </q-scroll-area>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useLocalizedField } from 'src/composables/useLocalizedField';
import { api } from 'src/boot/axios';

const props = defineProps<{
  role: 'admin' | 'inspector';
}>();

const router = useRouter();
const { t } = useI18n();
const { pickLocalized } = useLocalizedField();

interface NotificationItem {
  notificationId: number;
  message: string;
  messageEn?: string | null;
  type: string;
  isRead: boolean;
  createdAt: string;
  job: { jobId: number; inspectionType?: string | null } | null;
  round: { roundId: number } | null;
}

function notificationText(n: { message: string; messageEn?: string | null }) {
  return pickLocalized(n.message, n.messageEn);
}

function resolveAdminJobDetailPath(job: { jobId: number; inspectionType?: string | null }) {
  const isConstruction =
    job.inspectionType === 'CONSTRUCTION_INSPECTION' ||
    job.inspectionType === 'Construction' ||
    job.inspectionType === 'ตรวจก่อสร้าง';
  return isConstruction ? `/admin/work/cons/${job.jobId}` : `/admin/work/ins/${job.jobId}`;
}

function resolveInspectorJobDetailPath(round: { roundId: number } | null) {
  return round ? `/inspector/job/${round.roundId}` : '/inspector/Inspectsdashboard';
}

const notifications = ref<NotificationItem[]>([]);
const loading = ref(false);

const fetchNotifications = async () => {
  loading.value = true;
  try {
    const { data } = await api.get<NotificationItem[]>('/notifications');
    notifications.value = data;
  } catch (error) {
    console.error(t('adminManage.notifications.fetchError'), error);
  } finally {
    loading.value = false;
  }
};

onMounted(fetchNotifications);

const searchTerm = ref('');
const activeFilter = ref('all');
const selectedType = ref('all');
const sortOrder = ref('desc');
const showFilter = ref(false);
const showDetailDialog = ref(false);
const selectedNotification = ref<NotificationItem | null>(null);

const typeOptions = computed(() => [
  { label: t('adminManage.notifications.typeAll'), value: 'all' },
  { label: t('adminManage.notifications.typeAlert'), value: 'alert' },
  { label: t('adminManage.notifications.typeInfo'), value: 'info' },
]);

const sortOptions = computed(() => [
  { label: t('adminManage.notifications.sortNewestFirst'), value: 'desc' },
  { label: t('adminManage.notifications.sortOldestFirst'), value: 'asc' },
]);

const activeFilterCount = computed(() => {
  let count = 0;
  if (selectedType.value !== 'all') count++;
  if (activeFilter.value !== 'all') count++;
  if (sortOrder.value !== 'desc') count++;
  return count;
});

const resetFilter = () => {
  selectedType.value = 'all';
  activeFilter.value = 'all';
  sortOrder.value = 'desc';
};

const formatDate = (val: string) => {
  if (!val) return t('adminManage.notifications.noDate');
  try {
    const date = new Date(val);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hour = String(date.getHours()).padStart(2, '0');
    const minute = String(date.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} ${hour}:${minute}`;
  } catch {
    return val;
  }
};

const filters = computed(() => {
  const counts = {
    all: notifications.value.length,
    unread: notifications.value.filter((n) => !n.isRead).length,
    read: notifications.value.filter((n) => n.isRead).length,
  };

  return [
    { label: t('adminManage.notifications.filterAll'), value: 'all', count: counts.all },
    {
      label: t('adminManage.notifications.filterUnread'),
      value: 'unread',
      count: counts.unread > 0 ? counts.unread : undefined,
    },
    {
      label: t('adminManage.notifications.filterRead'),
      value: 'read',
      count: counts.read > 0 ? counts.read : undefined,
    },
  ];
});

const filteredNotifications = computed(() => {
  let result = [...notifications.value];

  if (activeFilter.value === 'unread') {
    result = result.filter((n) => !n.isRead);
  } else if (activeFilter.value === 'read') {
    result = result.filter((n) => n.isRead);
  }

  if (selectedType.value !== 'all') {
    result = result.filter((n) => n.type === selectedType.value);
  }

  if (searchTerm.value) {
    const term = searchTerm.value.toLowerCase();
    result = result.filter((n) =>
      `${n.message} ${n.messageEn ?? ''}`.toLowerCase().includes(term),
    );
  }

  result.sort((a, b) => {
    const dateA = new Date(a.createdAt).getTime();
    const dateB = new Date(b.createdAt).getTime();
    return sortOrder.value === 'desc' ? dateB - dateA : dateA - dateB;
  });

  return result;
});

const openDetail = (item: NotificationItem) => {
  if (!item.isRead) {
    void toggleRead(item);
  }

  if (props.role === 'admin') {
    if (item.job && item.round) {
      void router.push({
        path: resolveAdminJobDetailPath(item.job),
        query: { roundId: String(item.round.roundId) },
      });
      return;
    }
  } else if (item.job) {
    void router.push(resolveInspectorJobDetailPath(item.round));
    return;
  }

  selectedNotification.value = item;
  showDetailDialog.value = true;
};

const deleteAndClose = () => {
  if (selectedNotification.value) {
    void deleteNotification(selectedNotification.value.notificationId);
    showDetailDialog.value = false;
  }
};

const toggleRead = async (item: NotificationItem) => {
  const nextIsRead = !item.isRead;
  item.isRead = nextIsRead;
  try {
    await api.patch(`/notifications/${item.notificationId}/read`, { isRead: nextIsRead });
  } catch (error) {
    item.isRead = !nextIsRead;
    console.error(t('adminManage.notifications.toggleReadError'), error);
  }
};

const deleteNotification = async (id: number) => {
  const previous = notifications.value;
  notifications.value = notifications.value.filter((n) => n.notificationId !== id);
  try {
    await api.delete(`/notifications/${id}`);
  } catch (error) {
    notifications.value = previous;
    console.error(t('adminManage.notifications.deleteError'), error);
  }
};

const markAllAsRead = async () => {
  const previous = notifications.value.map((n) => n.isRead);
  notifications.value.forEach((n) => (n.isRead = true));
  try {
    await api.patch('/notifications/mark-all-read');
  } catch (error) {
    notifications.value.forEach((n, i) => (n.isRead = previous[i] ?? n.isRead));
    console.error(t('adminManage.notifications.markAllError'), error);
  }
};
</script>

<style scoped lang="scss" src="./NotificationListView.scss" />
