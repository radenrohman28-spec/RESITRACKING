import {dashboard} from './erp.js';
import {dateKey} from './packageData.js';
// Only the scan card is date-scoped; operational cards keep their current totals.
export const homeOrder=['today','pending','ready','transit','delivered','returns'];
export function scanHistory(db,requested='',now=new Date()){
 const today=dateKey(now);let day=today;
 if(/^\d{4}-\d{2}-\d{2}$/.test(requested)&&requested<=today&&dateKey(new Date(requested+'T12:00:00'))===requested)day=requested;
 const selected=new Date(day+'T12:00:00');
 return {day,today,isToday:day===today,label:selected.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'}),stats:dashboard(db,selected)};
}
