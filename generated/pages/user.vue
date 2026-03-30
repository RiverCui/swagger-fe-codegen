<template>
  <div class="page-container">
    <div class="search-bar">
      <el-input v-model="searchUsername" placeholder="用户名" clearable style="width: 200px; margin-right: 10px;" />
      <el-button type="primary" @click="handleSearch">搜索</el-button>
      <el-button @click="handleReset">重置</el-button>
      <el-button type="primary" @click="handleCreate">新建</el-button>
    </div>

    <Grid ref="gridRef" :fetchData="fetchData" :columnDefs="columnDefs" />

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑用户' : '新建用户'" width="500px" @close="handleDialogClose">
      <el-form ref="formRef" :model="formData" :rules="formRules" label-width="80px">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="formData.username" :disabled="isEdit" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input v-model="formData.password" type="password" show-password />
        </el-form-item>
        <el-form-item label="名" prop="firstName">
          <el-input v-model="formData.firstName" />
        </el-form-item>
        <el-form-item label="姓" prop="lastName">
          <el-input v-model="formData.lastName" />
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="formData.email" />
        </el-form-item>
        <el-form-item label="电话" prop="phone">
          <el-input v-model="formData.phone" />
        </el-form-item>
        <el-form-item label="状态" prop="userStatus">
          <el-input v-model.number="formData.userStatus" type="number" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { FormInstance, FormRules } from 'element-plus';
import Grid from '../components/Grid.vue';
import { createUser, updateUser, deleteUser, getUserByName } from '../api/user';
import type { User } from '../types';

const gridRef = ref();
const searchUsername = ref('');

const fetchData = async ({ page, pageSize }: { page: number; pageSize: number }) => {
  return {
    items: [] as User[],
    total: 0
  };
};

const columnDefs = [
  { field: 'id', headerName: 'ID', width: 80 },
  { field: 'username', headerName: '用户名', width: 120 },
  { field: 'firstName', headerName: '名', width: 100 },
  { field: 'lastName', headerName: '姓', width: 100 },
  { field: 'email', headerName: '邮箱', width: 180 },
  { field: 'phone', headerName: '电话', width: 130 },
  { field: 'userStatus', headerName: '状态', width: 80 },
  {
    field: 'action',
    headerName: '操作',
    width: 150,
    cellRenderer: ({ data }: { data: User }) => {
      return `<button class="el-button el-button--primary el-button--small" data-action="edit">编辑</button>
              <button class="el-button el-button--danger el-button--small" data-action="delete" style="margin-left: 5px;">删除</button>`;
    }
  }
];

const dialogVisible = ref(false);
const isEdit = ref(false);
const formRef = ref<FormInstance>();
const formData = reactive<User>({
  username: '',
  password: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  userStatus: undefined
});

const formRules: FormRules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
};

const handleSearch = () => {
  gridRef.value?.refresh();
};

const handleReset = () => {
  searchUsername.value = '';
  gridRef.value?.refresh();
};

const handleCreate = () => {
  isEdit.value = false;
  Object.assign(formData, {
    id: undefined,
    username: '',
    password: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    userStatus: undefined
  });
  dialogVisible.value = true;
};

const handleEdit = async (row: User) => {
  isEdit.value = true;
  try {
    const res = await getUserByName({ username: row.username! });
    Object.assign(formData, res);
    dialogVisible.value = true;
  } catch {
    ElMessage.error('获取用户信息失败');
  }
};

const handleDelete = (row: User) => {
  ElMessageBox.confirm('确认删除该用户吗？', '提示', {
    type: 'warning'
  }).then(async () => {
    try {
      await deleteUser({ username: row.username! });
      ElMessage.success('删除成功');
      gridRef.value?.refresh();
    } catch {
      ElMessage.error('删除失败');
    }
  });
};

const handleSubmit = async () => {
  if (!formRef.value) return;
  await formRef.value.validate(async (valid) => {
    if (valid) {
      try {
        if (isEdit.value) {
          await updateUser({ username: formData.username! }, formData);
          ElMessage.success('更新成功');
        } else {
          await createUser(formData);
          ElMessage.success('创建成功');
        }
        dialogVisible.value = false;
        gridRef.value?.refresh();
      } catch {
        ElMessage.error(isEdit.value ? '更新失败' : '创建失败');
      }
    }
  });
};

const handleDialogClose = () => {
  formRef.value?.resetFields();
};

const handleGridAction = (action: string, data: User) => {
  if (action === 'edit') {
    handleEdit(data);
  } else if (action === 'delete') {
    handleDelete(data);
  }
};
</script>

<style scoped>
.page-container {
  padding: 20px;
}

.search-bar {
  margin-bottom: 20px;
  display: flex;
  align-items: center;
}
</style>