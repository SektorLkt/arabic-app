import { useState } from 'preact/hooks';
import { AppProvider } from './ui/state';
import { FocusContext } from './ui/focus';
import { useRoute } from './ui/router';
import { TabBar } from './ui/components/TabBar';
import { UpdateBanner } from './ui/components/UpdateBanner';
import { Today } from './ui/screens/Today';
import type { Track } from './content/schema';
import { Path } from './ui/screens/Path';
import { Review } from './ui/screens/Review';
import { MyWords } from './ui/screens/MyWords';
import { Progress } from './ui/screens/Progress';
import { Settings } from './ui/screens/Settings';
import { Mistakes } from './ui/screens/Mistakes';
import { More } from './ui/screens/More';
import { LessonPlayer } from './ui/screens/LessonPlayer';
import { SectionTest } from './ui/screens/SectionTest';
import { ReadingTrainer } from './ui/screens/ReadingTrainer';

function Shell() {
  const route = useRoute();
  const [busy, setBusy] = useState(false);
  const focused = route.name === 'lesson' || route.name === 'test' || busy;
  let screen;
  switch (route.name) {
    case 'path': screen = <Path key={route.params.track ?? ''} initialTrack={route.params.track as Track | undefined} />; break;
    case 'lesson': screen = <LessonPlayer key={route.params.id} id={route.params.id} />; break;
    case 'test': screen = <SectionTest key={route.params.sectionId} sectionId={route.params.sectionId} />; break;
    case 'review': screen = <Review />; break;
    case 'mistakes': screen = <Mistakes />; break;
    case 'words': screen = <MyWords />; break;
    case 'progress': screen = <Progress />; break;
    case 'settings': screen = <Settings />; break;
    case 'more': screen = <More />; break;
    case 'reader': screen = <ReadingTrainer />; break;
    default: screen = <Today />;
  }
  return (
    <div class={`app ${focused ? 'focused' : ''}`}>
      <UpdateBanner />
      <FocusContext.Provider value={setBusy}>{screen}</FocusContext.Provider>
      {!focused && <TabBar current={route.name} />}
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
