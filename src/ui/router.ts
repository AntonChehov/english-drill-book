import {
  createRouter,
  createWebHashHistory,
  type RouteRecordRaw,
  type RouterHistory,
} from "vue-router";
import { documentTitle } from "../domain/document-title";
import AboutView from "./views/AboutView.vue";
import NotFoundView from "./views/NotFoundView.vue";
import StartView from "./views/StartView.vue";

export const appName = "English Drill Book";

/**
 * Every view of the app. Addresses live after the hash: GitHub Pages cannot rewrite unknown paths
 * to index.html, the hash survives reload on any static host.
 */
/** Study and what it imports: a chunk of its own, loaded when a unit is opened (C-06). */
const studyView = () => import("./study/StudyView.vue");

/**
 * Loads Study before it is opened, once the demo is added, so a unit can be opened when the
 * connection is lost afterwards. Failing here is said nowhere: opening tries again.
 */
export function prefetchStudy(): void {
  studyView().catch(() => undefined);
}

export const routes: RouteRecordRaw[] = [
  { path: "/", name: "start", component: StartView },
  {
    path: "/library",
    name: "library",
    component: () => import("./views/LibraryView.vue"),
    meta: { title: "Библиотека" },
  },
  {
    path: "/study/:pack/:unit",
    name: "study",
    component: studyView,
    meta: { title: "Занятие", wide: true },
  },
  {
    path: "/topics",
    name: "topics",
    component: () => import("./views/TopicsView.vue"),
    meta: { title: "Темы" },
  },
  { path: "/about", name: "about", component: AboutView, meta: { title: "О приложении" } },
  {
    path: "/:unknown(.*)*",
    name: "not-found",
    component: NotFoundView,
    meta: { title: "Страница не найдена" },
  },
];

export function createAppRouter(history: RouterHistory = createWebHashHistory()) {
  const router = createRouter({ history, routes });
  router.afterEach((to) => {
    document.title = documentTitle(appName, to.meta.title);
  });
  return router;
}
