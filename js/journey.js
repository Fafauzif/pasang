// The archive IDs are independent of the visitor's language.
export const coreWords=['tris','rob','rumah panggung','langgar'];
export const chapterEras=[0,1,1,2];
export const firstStop=[0,1,2,4];

export function newJourney(){
  return {stop:0,discovered:[],seen:[],visitedStops:[],visitedChapters:[],finished:false,
    progress:0,comparisonAvailable:false};
}

export function visitStop(journey,index){
  journey.stop=index;
  if(!journey.visitedStops.includes(index))journey.visitedStops.push(index);
}

export function recordTerm(journey,id){
  if(!coreWords.includes(id)||journey.discovered.includes(id))return false;
  journey.discovered.push(id);
  if(journey.discovered.length===coreWords.length)journey.finished=true;
  return true;
}

// A stop counts as read once its record has been opened. Stops 0-3 carry a core word; the overlook carries the F-03 scenario.
export function stopRead(journey,stop=journey.stop){
  return stop===4?journey.seen.includes('F-03'):journey.discovered.includes(coreWords[stop]);
}

export function routeProgress(z){
  return Math.max(0,Math.min(1,(21-z)/450));
}
