import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import { createMemoryHistory, createRouter } from "vue-router";
import { describe, expect, it } from "vitest";
import coursePack from "../../../demo/course.pack.json";
import drillsPack from "../../../demo/drills.pack.json";
import { keptDemo } from "../../domain/books/demo/kept";
import { createPinia, setActivePinia } from "pinia";
import { useLibrary } from "../library/library";
import StartView from "./StartView.vue";

async function start(packs = false): Promise<string> {
  const app = createSSRApp(StartView);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:rest(.*)*", component: StartView }],
  });
  const pinia = createPinia();
  app.use(pinia);
  setActivePinia(pinia);
  useLibrary().status = "ready";
  if (packs) {
    const kept = keptDemo([coursePack, drillsPack]);
    if (kept.kind !== "kept") throw new Error("the demo packs are not the kept demo");
    useLibrary().books = kept.packs.map((pack) => ({
      id: pack.id,
      title: pack.title,
      titleLanguage: pack.instructionLanguage ?? pack.language,
      demo: true,
      units: pack.units.map((unit) => ({
        id: unit.id,
        title: unit.title,
        exercises: unit.exercises.map((exercise) => exercise.id),
      })),
    }));
  }
  app.use(router);
  await router.push("/");
  await router.isReady();
  return renderToString(app);
}

const line = "Выбор файлов доступен в Chrome и Edge на компьютере.";

describe("StartView", () => {
  it("@req PROD-002 with no book added it offers the demo and names supported browsers", async () => {
    const html = await start();

    expect(html).toContain("Попробовать демо");
    const own = /<section class="own-books card"[^>]*>([\s\S]*?)<\/section>/.exec(html)?.[1] ?? "";
    expect(own).toContain(line);
    expect(own).not.toContain("<a");
  });

  it("@req PROD-002 the compatibility message remains beside the demo", async () => {
    expect(await start(true)).toContain(line);
  });
});
