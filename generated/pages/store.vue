<template>
  <div class="page-container">
    <el-form :inline="true" :model="searchForm" class="search-form">
      <el-form-item label="Order ID">
        <el-input v-model="searchForm.orderId" placeholder="Order ID" clearable />
      </el-form-item>
      <el-form-item label="Status">
        <el-select v-model="searchForm.status" placeholder="Select status" clearable>
          <el-option label="Placed" value="placed" />
          <el-option label="Approved" value="approved" />
          <el-option label="Delivered" value="delivered" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="onSearch">Search</el-button>
        <el-button @click="onReset">Reset</el-button>
      </el-form-item>
    </el-form>

    <div class="toolbar">
      <el-button type="primary" @click="handleCreate">New Order</el-button>
    </div>

    <Grid ref="gridRef" :fetchData="fetchData" :columnDefs="columnDefs" />

    <el-dialog v-model="dialogVisible" :title="isEdit ? 'Edit Order' : 'New Order'" width="500px" @close="handleClose">
      <el-form ref="formRef" :model="formData" :rules="formRules" label-width="100px">
        <el-form-item label="Pet ID" prop="petId">
          <el-input v-model="formData.petId" type="number" placeholder="Enter pet ID" />
        </el-form-item>
        <el-form-item label="Quantity" prop="quantity">
          <el-input v-model="formData.quantity" type="number" placeholder="Enter quantity" />
        </el-form-item>
        <el-form-item label="Status" prop="status">
          <el-select v-model="formData.status" placeholder="Select status" style="width: 100%">
            <el-option label="Placed" value="placed" />
            <el-option label="Approved" value="approved" />
            <el-option label="Delivered" value="delivered" />
          </el-select>
        </el-form-item>
        <el-form-item label="Ship Date" prop="shipDate">
          <el-date-picker v-model="formData.shipDate" type="datetime" placeholder="Select ship date" style="width: 100%" />
        </el-form-item>
        <el-form-item label="Complete">
          <el-switch v-model="formData.complete" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">Cancel</el-button>
        <el-button type="primary" @click="handleSubmit">Confirm</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import Grid from '../components/Grid.vue';
import { getOrderById, deleteOrder, placeOrder } from '../api/store';
import type { Order } from '../types';

const gridRef = ref<InstanceType<typeof Grid>>();

const searchForm = reactive({
  orderId: '',
  status: ''
});

const dialogVisible = ref(false);
const isEdit = ref(false);
const formRef = ref<FormInstance>();
const currentOrderId = ref<number>();

const formData = reactive<Order>({
  petId: undefined,
  quantity: undefined,
  status: 'placed',
  shipDate: undefined,
  complete: false
});

const formRules: FormRules = {
  petId: [{ required: true, message: 'Please enter pet ID', trigger: 'blur' }],
  quantity: [{ required: true, message: 'Please enter quantity', trigger: 'blur' }],
  status: [{ required: true, message: 'Please select status', trigger: 'change' }]
};

const columnDefs = [
  { field: 'id', headerName: 'Order ID', width: 100 },
  { field: 'petId', headerName: 'Pet ID', width: 100 },
  { field: 'quantity', headerName: 'Quantity', width: 100 },
  { 
    field: 'status', 
    headerName: 'Status', 
    width: 120,
    cellRenderer: ({ value }: { value: string }) => {
      const map: Record<string, string> = { placed: 'Placed', approved: 'Approved', delivered: 'Delivered' };
      return map[value] || value;
    }
  },
  { 
    field: 'shipDate', 
    headerName: 'Ship Date', 
    width: 180,
    cellRenderer: ({ value }: { value: string }) => value ? new Date(value).toLocaleString() : '-'
  },
  { 
    field: 'complete', 
    headerName: 'Complete', 
    width: 100,
    cellRenderer: ({ value }: { value: boolean }) => value ? 'Yes' : 'No'
  },
  {
    field: 'actions',
    headerName: 'Actions',
    width: 150,
    cellRenderer: ({ data }: { data: Order }) => {
      const editBtn = document.createElement('el-button');
      editBtn.textContent = 'Edit';
      editBtn.className = 'el-button el-button--primary el-button--small';
      editBtn.onclick = () => handleEdit(data);
      
      const deleteBtn = document.createElement('el-button');
      deleteBtn.textContent = 'Delete';
      deleteBtn.className = 'el-button el-button--danger el-button--small';
      deleteBtn.style.marginLeft = '8px';
      deleteBtn.onclick = () => handleDelete(data);
      
      const wrapper = document.createElement('div');
      wrapper.appendChild(editBtn);
      wrapper.appendChild(deleteBtn);
      return wrapper;
    }
  }
];

const fetchData = async ({ page, pageSize }: { page: number; pageSize: number }) => {
  if (searchForm.orderId) {
    const res = await getOrderById({ orderId: Number(searchForm.orderId) });
    return {
      items: res ? [res] : [],
      total: res ? 1 : 0
    };
  }
  return { items: [], total: 0 };
};

const onSearch = () => {
  gridRef.value?.refresh();
};

const onReset = () => {
  searchForm.orderId = '';
  searchForm.status = '';
  gridRef.value?.refresh();
};

const handleCreate = () => {
  isEdit.value = false;
  Object.assign(formData, { id: undefined, petId: undefined, quantity: undefined, status: 'placed', shipDate: undefined, complete: false });
  dialogVisible.value = true;
};

const handleEdit = async (row: Order) => {
  isEdit.value = true;
  currentOrderId.value = row.id;
  try {
    const res = await getOrderById({ orderId: row.id! });
    Object.assign(formData, res);
    dialogVisible.value = true;
  } catch {
    ElMessage.error('Failed to load order details');
  }
};

const handleDelete = (row: Order) => {
  ElMessageBox.confirm('Are you sure to delete this order?', 'Confirm', {
    type: 'warning'
  }).then(async () => {
    await deleteOrder({ orderId: row.id! });
    ElMessage.success('Deleted successfully');
    gridRef.value?.refresh();
  }).catch(() => {});
};

const handleClose = () => {
  formRef.value?.resetFields();
};

const handleSubmit = async () => {
  await formRef.value?.validate(async (valid) => {
    if (valid) {
      try {
        await placeOrder(formData);
        ElMessage.success('Saved successfully');
        dialogVisible.value = false;
        gridRef.value?.refresh();
      } catch {
        ElMessage.error('Failed to save');
      }
    }
  });
};
</script>

<style scoped>
.page-container {
  padding: 16px;
}
.search-form {
  margin-bottom: 16px;
}
.toolbar {
  margin-bottom: 16px;
}
</style>