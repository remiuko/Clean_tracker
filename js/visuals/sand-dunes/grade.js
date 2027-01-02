/* A full, silky tonal curve that keeps the ripples in the sand crisp. l is brightness, 0 to 255. */
gradeAt=(u,v,l)=>({ glow:smooth(78,195,l)*.78,strength:smooth(10,72,l)*.88 });
