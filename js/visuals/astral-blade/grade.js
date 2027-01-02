/* Recolours the moon, the water path and the wind trail, and keeps the blade's silhouette crisp.
   u and v run from 0 to 1 across and down the painting. l is brightness, 0 to 255. */
gradeAt=(u,v,l)=>{
  const moon=((u-.735)/.16)**2+((v-.495)/.22)**2;
  const path=smooth(.54,.68,v)*smooth(65,195,l);
  return {
    glow:(1-smooth(.08,1,moon))*smooth(88,225,l)*.82+path*.52,
    strength:smooth(14,76,l)*.86
  }
};
