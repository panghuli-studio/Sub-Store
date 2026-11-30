<script setup>
import {computed} from 'vue';
// 数值只由外层表单的 v-model 持有；这里再绑一次会和它互相覆盖。
const props=defineProps({quota:{type:Object,required:true},fetched:{type:Object,default:()=>({})}});
const metered=computed(()=>props.quota.plan!=='unlimited');
const cyclic=computed(()=>props.quota.plan==='cycle');
const auto=(key,unit='')=>props.fetched[key]===undefined?'':`订阅返回 ${props.fetched[key]}${unit}`;
// 订阅返回了的项允许留空，其余必填，保证每个订阅都没有“未知”。
const rule=(key,base='')=>[props.fetched[key]===undefined?'required':'',base].filter(Boolean).join('|');
</script>
<template><FormKit type="group" name="quota">
<FormKit name="plan" type="select" label="计费方式" :options="{cycle:'周期套餐',pack:'流量包，用完为止',unlimited:'不限量'}"/>
<template v-if="metered">
<FormKit key="total" name="total" type="number" label="总流量（GB）" min="0" step="any" :placeholder="auto('total',' GB')" :validation="rule('total','min:0')" preserve/>
<FormKit key="used" name="used" type="number" label="已用流量（GB）" min="0" step="any" :placeholder="auto('used',' GB')" :validation="rule('used','min:0')" preserve/>
</template>
<template v-if="cyclic">
<FormKit name="reset" type="select" label="重置方式" :options="{monthly:'每月固定日期',days:'每隔固定天数'}"/>
<FormKit v-if="quota.reset!=='days'" key="resetDay" name="resetDay" type="number" label="每月几号重置" min="1" max="31" :placeholder="auto('resetDay',' 号')" :validation="rule('resetDay','between:1,31')" preserve/>
<template v-else>
<FormKit key="startDate" name="startDate" type="date" label="任一次重置日期" validation="required" preserve/>
<FormKit key="cycleDays" name="cycleDays" type="number" label="周期天数" min="1" validation="required|min:1" preserve/>
</template>
</template>
<FormKit name="expiry" type="select" label="有效期" :options="{date:'指定到期日',forever:'长期有效'}"/>
<FormKit v-if="quota.expiry!=='forever'" key="expire" name="expire" type="date" label="到期日" :help="auto('expire')" :validation="rule('expire')" preserve/>
</FormKit></template>
