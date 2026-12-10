/* A full Studio lesson file (same shape Studio saves) may replace a draft only for the SAME destination:
 * same course profile and same lesson number. Anything else is refused, so a file can never land in another Unit or book. */
export function validateStudioLessonFile(pkg,target){
 if(!pkg||typeof pkg!=='object'||Array.isArray(pkg))return {ok:false,reason:'Not a Studio lesson file.'};
 if(!pkg.courseProfileId||pkg.courseProfileId!==target.courseProfileId)return {ok:false,reason:'This file belongs to another course ('+(pkg.courseProfileId||'none')+').'};
 if(String(pkg.lessonNumber||'').toLowerCase()!==String(target.lessonNumber||'').toLowerCase())return {ok:false,reason:'This file is lesson '+pkg.lessonNumber+', the active draft is '+target.lessonNumber+'.'};
 if(pkg.courseLessonKey&&target.courseLessonKey&&pkg.courseLessonKey!==target.courseLessonKey)return {ok:false,reason:'Lesson key does not match this destination.'};
 if(!Array.isArray(pkg.screens)||!pkg.screens.length||pkg.screens.length>80)return {ok:false,reason:'A lesson needs 1-80 slides.'};
 for(const sc of pkg.screens)if(!sc||!Array.isArray(sc.blocks))return {ok:false,reason:'A slide has no blocks list.'};
 const text=JSON.stringify(pkg);
 if(/data:(?!image\/(?:jpeg|png|webp|svg\+xml))/i.test(text))return {ok:false,reason:'Unsupported embedded data.'};
 return {ok:true,lesson:pkg};
}
